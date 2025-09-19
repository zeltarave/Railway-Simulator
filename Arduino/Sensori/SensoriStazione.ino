#include <WiFiNINA.h>

#include <SPI.h>

#include <MFRC522.h>

#include <ArduinoJson.h>

#include "secrets.h"


//PIN
#define RFID_RESET_PIN 2
#define RFID_SS_PIN 10

#define PASSAGGIO_LIVELLO_PIN A2

#define PULSANTE1_PIN 9
#define PULSANTE2_PIN 8
#define PULSANTE3_PIN 7
#define PULSANTE4_PIN 6
#define PULSANTE5_PIN 5
#define PULSANTE6_PIN 4
#define PULSANTE7_PIN 3
#define PULSANTE8_PIN A6
#define PULSANTE9_PIN A7

#define SWITCH_MODE_PIN A3

#define BREATH_DELAY 50

//MODULO RFID
MFRC522 rfid(10, 2);
const byte trainBlocks[] = { 18, 13, 8, 18, 18, 13, 13, 8, 8 };

//MODULO WIFI
char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;
int keyIndex = 0;
int status = WL_IDLE_STATUS;
char server[] = "51.21.194.19";
WiFiClient client;


//VARIABILI GLOBALI
int selectedPosition = 0;
int selectedTrain = 0;
int previuosLevelCrossingState = -1;

unsigned long previousTimeLevelCrossing = 0;
unsigned long previousTimeInfo = 0;

String controlPointID[] = { "CPLE", "CPLE2", "CPPL", "CPB1", "CPB2", "CPB3", "CPB4", "CPBT2", "CPBT" };



void setup() {
  Serial.begin(9600);
  /*while (!Serial)
    ;*/

  Serial1.begin(9600);


  pinMode(PULSANTE1_PIN, INPUT_PULLUP);
  pinMode(PULSANTE2_PIN, INPUT_PULLUP);
  pinMode(PULSANTE3_PIN, INPUT_PULLUP);
  pinMode(PULSANTE4_PIN, INPUT_PULLUP);
  pinMode(PULSANTE5_PIN, INPUT_PULLUP);
  pinMode(PULSANTE6_PIN, INPUT_PULLUP);
  pinMode(PULSANTE7_PIN, INPUT_PULLUP);
  pinMode(PULSANTE8_PIN, INPUT_PULLUP);
  pinMode(PULSANTE9_PIN, INPUT_PULLUP);

  pinMode(PASSAGGIO_LIVELLO_PIN, INPUT_PULLUP);

  pinMode(SWITCH_MODE_PIN, INPUT_PULLUP);

  //passaggioLivello.attach(PASSAGGIO_LIVELLO_PIN);


  if (WiFi.status() == WL_NO_MODULE) {
    Serial.println("Communication with WiFi module failed!");
    while (true)
      ;
  }

  while (status != WL_CONNECTED) {
    Serial.print("Attempting to connect to SSID: ");
    Serial.println(ssid);
    status = WiFi.begin(ssid, pass);
    delay(10000);
  }
  SPI.begin();
  rfid.PCD_Init();

  Serial.println("Benvenuto");
}

void loop() {

  /*while (client.available()) {
    char c = client.read();
    Serial.write(c);
  }

  // if the server's disconnected, stop the client:
  if (!client.connected()) {
    Serial.println();
    Serial.println("disconnecting from server.");
    client.stop();*/

  if (getSelectedTrain() > 0 && getSelectedPosition() > 0) {
    if (rfid.PICC_IsNewCardPresent() && rfid.PICC_ReadCardSerial()) {
      byte buffer[18];
      byte size = 18;
      if (getTrainID(trainBlocks[getSelectedTrain() - 1], buffer, &size) > 0) {
        Serial.print("Selected Position: ");
        Serial.println(getSelectedPosition());
        Serial.print("Selected Train: ");
        Serial.println(getSelectedTrain());
        for (uint8_t i = 0; i < 4; i++) {
          Serial.write(buffer[i]);
        }
        Serial.println();
        sendData(buffer);
      }
    }
  }

  //if (millis() - previousTimeLevelCrossing > 500) {
  //previousTimeLevelCrossing = millis();
  sendLevelCrossingState(!digitalRead(PASSAGGIO_LIVELLO_PIN));
  //}

  //if (millis() - previousTimeInfo > 1000) {
  // previousTimeInfo = millis();
  Serial1.print(previuosLevelCrossingState);
  Serial1.print("|");
  getPlatformInfo("1");
  getPlatformInfo("13");
  getPlatformInfo("7");
  Serial1.println();
  //}*/
}


int getPressedButton() {
  if (digitalRead(PULSANTE1_PIN) == LOW) {
    return 9;
  } else if (digitalRead(PULSANTE2_PIN) == LOW) {
    return 8;
  } else if (digitalRead(PULSANTE3_PIN) == LOW) {
    return 7;
  } else if (digitalRead(PULSANTE4_PIN) == LOW) {
    return 6;
  } else if (digitalRead(PULSANTE5_PIN) == LOW) {
    return 5;
  } else if (digitalRead(PULSANTE6_PIN) == LOW) {
    return 4;
  } else if (digitalRead(PULSANTE7_PIN) == LOW) {
    return 3;
  } else if (digitalRead(PULSANTE8_PIN) == LOW) {
    return 2;
  } else if (digitalRead(PULSANTE9_PIN) == LOW) {
    return 1;
  } else {
    return 0;
  }
}

int getSelectedTrain() {
  if (digitalRead(SWITCH_MODE_PIN) == LOW) {
    int pressed = getPressedButton();
    if (pressed != 0) {
      selectedTrain = pressed;
    }
  }
  return selectedTrain;
}

int getSelectedPosition() {
  if (digitalRead(SWITCH_MODE_PIN) == HIGH) {
    int pressed = getPressedButton();
    if (pressed != 0) {
      selectedPosition = pressed;
    }
  }
  return selectedPosition;
}

byte getTrainID(byte block, byte* buffer, byte* size) {
  MFRC522::MIFARE_Key key;
  for (byte i = 0; i < 6; i++) key.keyByte[i] = 0xFF;


  MFRC522::StatusCode status;

  status = rfid.PCD_Authenticate(MFRC522::PICC_CMD_MF_AUTH_KEY_A, block, &key, &(rfid.uid));
  if (status != MFRC522::STATUS_OK) {
    return -3;
  }

  status = rfid.MIFARE_Read(block, buffer, size);
  if (status != MFRC522::STATUS_OK) {
    return -4;
  }


  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  return 1;
}

void sendData(byte* buffer) {
  Serial.println("\nStarting connection to server...");
  if (client.connect(server, 80)) {
    Serial.print("Connected");
    client.print("PUT /api/v1/trains/");
    for (uint8_t i = 0; i < 7; i++) {
      client.write(buffer[i]);
    }
    client.print(" HTTP/1.1\r\n");
    client.print("Host: 51.21.194.19\r\n");
    client.print("Content-Type: application/json\r\n");
    client.print("Content-Length: ");
    client.print(29 + controlPointID[getSelectedPosition() - 1].length());
    client.print("\r\n");
    client.print("\r\n");
    client.print("{\r\n");
    client.print("    \"last_position\": \"");
    client.print(controlPointID[getSelectedPosition() - 1]);
    client.print("\"\r\n");
    client.print("}\r\n");
    client.println();
  }
  while (!client.available())
    ;
  while (client.available())
    client.read();
  if (!client.connected()) {
    Serial.println();
    Serial.println("disconnecting from server.");
    client.stop();
  }
}

void sendLevelCrossingState(int state) {
  if (previuosLevelCrossingState != state) {
    Serial.print("Ho cambiato stato: ");
    Serial.println(state);
    previuosLevelCrossingState = state;
    if (client.connect(server, 80)) {
      Serial.println("Sto inviando i dati del passaggio a livello");
      client.print("PUT /api/v1/level-crossings/3 HTTP/1.1\r\n");
      client.print("Host: 51.21.194.19\r\n");
      client.print("Content-Type: application/json\r\n");
      if (state) {
        client.print("Content-Length: 36\r\n");
      } else {
        client.print("Content-Length: 34\r\n");
      }
      client.print("\r\n");
      client.print("{\r\n");
      if (state) {
        client.print("    \"current_status\": \"CLOSED\"\r\n");
      } else {
        client.print("    \"current_status\": \"OPEN\"\r\n");
      }
      client.print("}\r\n");
      client.println();
    }
    while (!client.available())
      ;
    while (client.available())
      client.read();
    if (!client.connected()) {
      Serial.println();
      Serial.println("disconnecting from server.");
      client.stop();
    }
  }
}

void getPlatformInfo(String platformID) {
  JsonDocument doc;
  String response = "";
  if (client.connect(server, 80)) {
    client.print("GET /api/v1/platforms/");
    client.print(platformID);
    client.print(" HTTP/1.1\r\n");
    client.print("Host: 51.21.194.19\r\n");
    client.println();
  }
  while (!client.available())
    ;
  if (client.available()) {
    client.readStringUntil('{');
    response += "{";
  }

  while (client.available()) {
    response += (char)client.read();
  }
  if (!client.connected()) {
    Serial.println();
    Serial.println("disconnecting from server.");
    client.stop();
  }
  deserializeJson(doc, response);
  String trainID = doc["platform"]["current_train_id"];
  Serial1.print(trainID);
  Serial1.print("|");
}