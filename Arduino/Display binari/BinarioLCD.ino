#include <LiquidCrystal.h>

#include <SoftwareSerial.h>

#include <Servo.h>


//SOFTWARE SERIAL
#define rxPin 12
#define txPin 8
SoftwareSerial SoftSerial(rxPin, txPin);



//SERVOMOTORE
#define PASSAGGIO_LIVELLO_PIN 9
Servo passaggioLivello;
String previousServoState = "";


//DISPLAY LCD
const int rs = 2, en = 3, d4 = 4, d5 = 5, d6 = 6, d7 = 7;
LiquidCrystal lcd(rs, en, d4, d5, d6, d7);

byte regionale1[] = {
  B01111,
  B00100,
  B00100,
  B01111,
  B00101,
  B00100,
  B00100,
  B00100
};

byte regionale2[] = {
  B10000,
  B01000,
  B01000,
  B10000,
  B00000,
  B00000,
  B10000,
  B01000
};

byte interCity1[] = {
  B00001,
  B01010,
  B00010,
  B01010,
  B01010,
  B01010,
  B00001,
  B00000
};

byte interCity2[] = {
  B11000,
  B00100,
  B00000,
  B00000,
  B00000,
  B00100,
  B11000,
  B00000
};

//VARIABILI GLOBALI
String stationInfo[4];
int platformNumber = 1;

unsigned long previousTime = 0;

void setup() {

  SoftSerial.begin(9600);
  Serial.begin(9600);

  passaggioLivello.attach(PASSAGGIO_LIVELLO_PIN);

  lcd.begin(16, 2);

  lcd.createChar(0, regionale1);
  lcd.createChar(1, regionale2);
  lcd.createChar(2, interCity1);
  lcd.createChar(3, interCity2);

  SoftSerial.readStringUntil('\n');
}

void loop() {
  
  updateData(stationInfo);
  setServoState();
if(millis() - previousTime > 2000){
  previousTime = millis();
   writeOnLCD(platformNumber++);
   if(platformNumber > 3){
    platformNumber = 1;
   }
}
 
}

void setInterCityLogo() {
  lcd.setCursor(0, 1);
  lcd.write(byte(2));
  lcd.write(byte(3));
}

void setRegionaleLogo() {
  lcd.setCursor(0, 1);
  lcd.write(byte(0));
  lcd.write(byte(1));
}

void setEmptyLogo() {
  lcd.setCursor(0, 1);
  lcd.print("  ");
}

void setAltaVelocitaLogo() {
  lcd.setCursor(0, 1);
  lcd.print("AV");
}

void setNumeroBinario(int binario) {
  lcd.setCursor(15, 0);
  lcd.print(binario);
}

void setIdTreno(String idTreno) {
  lcd.setCursor(4, 1);
  lcd.print(idTreno);
}

void setDestinazione(String destinazione) {
  lcd.setCursor(0, 0);
  lcd.print(destinazione);
}

void updateData(String* array) {
  while (!SoftSerial.available())
    ;

  String readData = SoftSerial.readStringUntil('\n');

  int arrayIndex = 0;
  int startIndex = 0;
  for (int i = 0; i < readData.length(); i++) {
    if (readData[i] == '|') {
      array[arrayIndex] = readData.substring(startIndex, i);
      arrayIndex++;
      startIndex = i + 1;
      if (arrayIndex >= 4) {
        break;
      }
    }
  }
}

void setServoState() {
  if (previousServoState != stationInfo[0]) {
    previousServoState = stationInfo[0];
    if (stationInfo[0] == "1") {
      passaggioLivello.write(map(30, 0, 179, 0, 1023));
    } else {
      passaggioLivello.write(map(120, 0, 179, 0, 1023));
    }
  }
}

void writeOnLCD(int platform) {
  lcd.clear();
  if (stationInfo[platform].startsWith("FR") || stationInfo[platform].startsWith("FA") || stationInfo[platform].startsWith("FB")) {
    setAltaVelocitaLogo();
  } else if (stationInfo[platform].startsWith("IC")) {
    setInterCityLogo();
  } else if (stationInfo[platform].startsWith("R")) {
    setRegionaleLogo();
  }

  if (stationInfo[platform] != "null") {
    setIdTreno(stationInfo[platform]);
  }
  if (platform == 3) {
    setNumeroBinario(platform + 1);
  } else {
    setNumeroBinario(platform);
  }
}
