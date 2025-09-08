#  1.Introduzione


## 1.1 Descrizione del contesto e degli obiettivi del progetto


L'obiettivo del progetto è quello di simulare una stazione ferroviaria utilizzando i dati sulla posizione dei treni, forniti dai sensori posti su dei nodi IoT.




## 1.2 Elenco dei requisiti

Caricamento di un nuovo treno:
 - L'utente deve essere in grado di poter caricare un nuovo treno, tra quelli predefiniti.

Spostamento del treno:
 - L'utente deve poter aggiornare l'ultima posizione rilevata del treno ed il treno nel modello digitale deve riflettere questo cambiamento.
 - Una volta raggiunta l'ultima posizione rilevata, il treno deve continuare a muoversi, senza oltrepassare il punto in cui è presente il successivo rilevamento della posizione.

 Passaggio a livello:
 - Nel caso fosse presente un passaggio a livello, il treno deve continuare il suo percorso solo nel caso in cui questo sia chiuso.
 - Impostando l'ultima posizione ad un punto di rilevamento della posizione oltre il passaggio a livello, il treno non controllerà lo stato del passaggio a livello.

 Aggiornamento ultima posizione rilevata
 - L'utente deve poter aggiornare l'ultima posizione scegliendo quale treno si desidera spostare e indicando a quale punto di rilevamento far spostare il treno.

 Treno sul binario
 - L'utente deve poter visualizzare i treni che stanno occupando uno specifico binario della stazione.
 


# 2. Architettura complessiva

## 2.1 Descrizione dell'architettura generale, comprese le componenti principali e le loro interazioni

### Backend

Il backend principalmente è composto da Node.js (usando il framework Express) per creare delle API RESTful per creare una comunicazione con il server. Inoltre è composto dal database relazionale PostgresSQL. Il backend presenta delle operazioni CRUD oltre ad operazioni personalizzate per gestire in maniera intelligente alcune situazioni (es: assegnare un binario ad un treno in maniera intelligente in base allo stato dei binari di una stazione); tutto ciò avviene interrogando PostgresSQL per ottenere dei risultati precisi ed efficaci.

### Frontend

Il frontend è rappresentato da FlexSim. Interagisce con il backend per ottenere tutti i dati necessari (es: dati dei treni, dati delle stazioni, binari associati alle stazioni, rotte di un treno, ...), per impostare correttamente il funzionamento di una rete ferroviaria reale.

### Nodi IoT
Lo scopo dei nodi IoT è sia quello di raccogliere informazioni dal mondo reale, sia quello di riflettere i cambiamenti che avvengono nel database.
Si distinguono i nodi IoT che hanno lo scopo di rilevare la presenza del treno in un dato punto...

## 2.2 Descrizione del ruolo dei microservizi nella comunicazione tra la simulazione e il mondo reale

Ricevuto la posizione da parte di un treno, il microservizio che gestisce la rotta dei treni, segna come occupati i binari corrispondenti. In questo modo altri treni in arrivo saranno indirizzati su un altro binario.
Il microservizio del passaggio a livello si occupa di memorizzare lo stato del passaggio a livello ricevuto dal nodi IoT corrispondente.

# 3. Progettazione e implementazione dei modelli di simulazione

## 3.1 Descrizione del layout dei modelli di simulazione sviluppati in Flexsim per rappresentare il sistema di produzione/shopfloor, inclusi i dettagli dei modelli utilizzati (es. modelli 3D custom, fixed resource, operai, task, ecc.)

La nostra simulazione prevede delle rotte AGV posizionate in base alla posizione dei binari presenti in una stazione. Ogni binario è rappresentato da un conveyor utilizzato solo per estetica (non funziona sulla base dei conveyor bensì sulle rotte AGV come detto prima).

### 3.1.1 AGV - Modello 3D di una motrice di Treno

![AGV Treno](./images/train_agv.png)
Questo modello rappresenta la testa del treno, ed è il fulcro del nostro sistema: in base a questa testa verrà avviato il Process Flow specifico per un Task Executer (vedi [Process Flow Task Executer](#322-process-flow-task-executer)).

### 3.1.2 Modello 3D del Vagone di un Treno

![Vagone Treno](./images/wagon.png)
Questo modello rappresenta il vagone di un treno. Viene attaccato un treno all'avvio della simulazione tramite il codice presente nel [Process Flow Task Executer](#322-process-flow-task-executer).

### 3.1.3 Modello 3D finale di un Treno

![Treno finale](./images/treno_finale.png)
Questo modello rappresenta come dovrebbe essere un treno all'inizio della simulazione. All'AGV iniziale vengono aggiunti 3 Vagoni (in base a quello dichiarato nel codice iniziale) e alla fine viene inserita un altra motrice girata nel verso opposto.

### 3.1.4 Modello 3D del Passaggio a Livello

![Passaggio a Livello](./images/passaggio_a_livello.png)

Questo modello rappresenta il passaggio a livello; si apre quando non sta passando nessun treno in quella zona, altrimenti viene chiuso per permettere il passaggio del treno.

### 3.1.5 Rappresentazione parziale di una stazione di arrivo/destinazione

![Rappresentazione parziale di una stazione di arrivo/destinazione](./images/rappresentazione_parziale_stazione.png)

Questa rappresentazione prevede 2 binari; ogni binario è rappresentato da un Control Point posizionato sulla AGV Network per poter raggiungere suddetto binario più facilmente.

### 3.1.6 Crediti

Modello Treno: [Claudia M.](https://3dwarehouse.sketchup.com/model/6a778b80-486b-4d00-9d85-2078e846a19f/train)
Modello Passaggio a Livello: [LED Signal Guy](https://3dwarehouse.sketchup.com/model/dcd74c92-92d3-4692-abe2-1deb532d5844/Italy-Level-Crossing-Signal-Singular-lamp)
Modello Stazione: [Ingegner Fois 96](https://3dwarehouse.sketchup.com/model/43195d638babe1f85126cd0795a9c1f0/RAILWAY-STATION-2)
Modello Banchina: [Andrew P.](https://3dwarehouse.sketchup.com/model/43054450-4790-428a-bd42-5c428cd95fec/Railway-Station)

## 3.2 Descrizione delle regole di comportamento e delle logiche implementate all'interno dei modelli

### 3.2.1 Process Flow Generale
![Process Flow Generale](./images/process_flow_generale.png)

Il Process Flow Generale si avvia subito all'inizio della simulazione. 

- ```assignPlatformsArray```: Non appena viene avviato, viene creato un array in base ai binari presenti sul modello. Questo serve per tener traccia di tutti i binari presenti.
- Subito dopo, iniziano tutte le chiamate al server, in particolare:
    - ```getTrainRoutes```: Serve a recuperare tutte le rotte dei treni presenti sul DB.
    - ```getStations```: Serve a recuperare tutte le stazioni presenti sul DB.
    - ```getPlatforms```: Serve a recuperare tutti i binari presenti sul DB.
    - ```resetAllLastPosition```: Serve a ripristinare tutte le ultime posizioni dei treni presenti  alla situazione iniziale (```last_position = null```).
    - ```resetAllPlatforms```: Serve a ripristinare tutti gli stati dei binari presenti per ogni stazione alla situazione iniziale (```status = AVAILABLE```).
    - ```setPlatformIDForTrainRoute```: Una funzionalità intelligente che serve ad assegnare il binario per ogni rotta a cui il treno si deve fermare in base alla stazione di arrivo. Viene assegnato il primo binario con ```status = AVAILABLE```). 
    - ```setPlatformLabel```: In base all'array iniziale ottenuto da ```assignPlatformsArray```, ad ogni binario vengono assegnate della label in base alla stazione in cui si trova e a che numero di binario si tratta.
    - ```setCPForTrainRoute```: In base alla stazione di arrivo e in base al binario ottenuto con ```setPlatformIDForTrainRoute``` viene assegnato un percorso di Control Point che il treno deve eseguire.
    - ```setupLevelCrossing```: Serve ad azzerare la label ```previousLevelCrossingState``` del passaggio a livello.
    - ```assignTrainsA```: Inizializza un array di treni provenienti dalla direzione A.
    - ```assignTrainsC```: Inizializza un array di treni provenienti dalla direzione C.
    - ```checkLevelCrossing```: Controlla se lo stato del passaggio a livello è cambiato o meno.
    - ```setTrainID```: Carica il treno quando riceve un Control Point iniziale valido della direzione del treno e manda un messaggio al Task Executer.


### 3.2.2 Process Flow Task Executer
![Process Flow Task Executer](./images/process_flow_te.png)

All'avvio della simulazione gli AGV presenti nel modello vengono inizializzati. Per ciascun AGV sono creati tre vagoni e una coda, i quali sono poi attaccati come trailer all'AGV. La forma dell'AGV è poi modificata impostandola su quella di un treno.

Il trigger per la seconda parte del process flow è "On Message". Il messaggio è inviato dal process flow generale solo quando il treno viene effettivamente caricato. 
Alla ricezione del messaggio viene calcolata la direzione in cui il treno e diretto.
Nella sezione "customTravel" si interroga il server per verificare quale sia l'ultima posizione rilevata.
In caso la posizione sia mutata rispetto alla precedente, l'AGV passa in modalità Teleport, con la quale la velocità viene aumentata in modo da spostare immediatamente il treno nella posizione in cui si trova effettivamente nella realtà.

La terza parte del process flow è quella che permette al treno di continuare il suo viaggio. Il trigger che attiva questa parte è "On AGV Pre Arrival", evento scatenato quando l'AGV sta per arrivare al control point. Ogni volta che l'AGV arriva ad un nuovo control point, la posizione corrente del treno su FlexSim (non nella realtà) viene salvata nella label "actualControlPoint" dell'AGV. Nel caso in cui il treno non abbia ancora raggiunto il prossimo control point associato al mondo reale, il treno viene fatto avanzare ancora, altrimenti si ferma. Nel caso in cui l'ultimo control point raggiunto sia quello di un passaggio a livello, questa parte di process flow attende che il passaggio a livello si sia chiuso prima di procedere con il viaggio.
Per far sì che il treno continui a muoversi, dopo che sia sia fermato in attesa che il treno reale arrivi sul control point sul quale si è fermato, nella seconda parte del process flow è presente un "Create Token", che è invocato quando la posizione alla quale il treno reale è arrivato, coincide con quella del suo gemello digitale. Il create token punta al blocco "keepMovingTrain". In questo modo il treno è in grado di ripartire anche senza il trigger "On AGV Pre Arrival".

L'ultima parte di process flow, è quella che gestisce il comportamento dell'AGV nel caso abbia terminato la rotta. Il trigger che aziona questa parte di process flow è sempre "On AGV Pre Arrival" e verifica se la posizione raggiunta coincide con l'ultima destinazione della rotta.

### 3.2.3 Process Flow Decision Point Conveyor Strada Passaggio a Livello

![Process Flow Decision Point](./images/process_flow_dp.png)

- Nella ```SourceOnMessage```, dal [Process Flow Generale](#321-process-flow-generale), in ```checkLevelCrossing``` riceve un messaggio che serve per aggiornare lo stato del passaggio a livello.

- Nella ```SourceOnArrival```, ogni macchina che passa sopra il Decision Point che ha questo Process Flow, in base allo stato del passaggio a livello che viene continuamente aggiornato dalla ```SourceOnMessage``` decide che cosa si deve fare:
  - Se lo stato del passaggio a livello è ```1``` (CHIUSO) allora si passa al codice ```Stop Code``` che permette di far fermare le macchine prima di passare il passaggio a livello. Dopodiché si attende e si ritorna dinuovo al ```Decide```, dove verrà rianalizzato lo stato del passaggio a livello.
  - Se lo  stato del passaggio a livello è ```0``` (APERTO) allora si passa al ```Resume Code``` per far riprendere il flusso delle macchine.

### 3.2.4 Process Flow Sbarra Passaggio a Livello

![Process Flow Sbarra Passaggio a Livello](./images/process_flow_pl.png)

- Nella ```SourceOnMessage```, dal [Process Flow Generale](#321-process-flow-generale), in ```checkLevelCrossing``` riceve un messaggio che serve per aggiornare lo stato del passaggio a livello.
- Se lo stato del passaggio a livello è ```1``` (CHIUSO) allora inizierà l'animazione di chiusura del passaggio a livello.
- Se lo stato del passaggio a livello è ```0``` (APERTO) allora inizierà l'animazione di apertura del passaggio a livello.

# 4. Comunicazione tra la simulazione e il mondo reale

## 4.1 Perché Express.js/PostgresSQL?

### Express.js

La scelta di Express.js (framework di Node.js) ricade sul fatto che Express.js è un framework minimale che offre gli strumenti essenziali per costruire API robuste senza imporre una struttura rigida, permettendo di personalizzare l'architettura in base alle esigenze specifiche del prodotto.
Essendo uno dei framework Node.js più popolari, Express.js beneficia di un vasto ecosistema di middleware. Questi moduli pre-costruiti semplificano l'implementazione di funzionalità comuni, come la gestione degli errori, la validazione, la sicurezza.

### PostgresSQL

Per la gestione dei dati persistenti, la scelta è ricaduta su **PostgresSQL** poiché è un sistema di gestione di database relazionale (RDBMS) open-source noto per la sua affidabilità, l'integrità dei dati (aderenza alle proprietà ACID - Atomicità, Consistenza, Isolamento, Durabilità).
Offre un set completo di funzionalità SQL, supporto per tipi di dati avanzati (inclusi JSON, ENUM), transazioni, chiavi esterne con diverse politiche (**ON DELETE CASCADE, ON DELETE SET NULL**), ecc...

Quindi, arrivando alle conclusioni, la combinazione di Express.js e PostgresSQL fornisce una piattaforma flessibile, performante e affidabile per lo sviluppo del backend, capace di gestire sia la logica API che le interazioni complesse con i dati.

## 4.2 Architettura PUSH/PULL

Per garantire una gestione efficiente dei dati, è stata adottata un'architettura di comunicazione PUSH/PULL.

### Modello PULL

Il modello PULL serve per far interagire il client (es: FlexSim) che richiede attivamente dati specifici o esegue operazioni CRUD sul server.

### Modello PUSH 

Per ottenere aggiornamenti frequenti sullo stato del sistema il client FlexSim interroga all'inizio e periodicamente endpoint API specifici. 

## 4.3 Endpoint API

Ogni Endpoint API inizia con **/api/v1/**
### 4.3.1. Stazioni (`/stations`)

Endpoint per la gestione delle stazioni ferroviarie.

---

#### 4.3.1.1 Recupera Lista Stazioni

* **Endpoint:** `GET /api/v1/stations`
* **Descrizione:** Recupera una lista di tutte le stazioni presenti nel sistema, con supporto per paginazione e ordinamento.
* **Parametri Query Opzionali:**
    * `limit` (Integer, default: 10): Numero massimo di stazioni da restituire. Max: 100.
    * `offset` (Integer, default: 0): Numero di stazioni da saltare per la paginazione.
    * `sortBy` (String, default: 'name'): Campo per cui ordinare i risultati. Valori consentiti: `station_id`, `name`, `city`, `country_code`, `created_at`, `updated_at`.
    * `order` (String, default: 'ASC'): Direzione dell'ordinamento. Valori consentiti: `ASC`, `DESC`.
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "stations": [
            {
                "station_id": 1,
                "name": "Roma Termini",
                "city": "Roma",
                "country_code": "IT",
                "created_at": "2025-05-15T10:00:00.000Z",
                "updated_at": "2025-05-15T10:00:00.000Z"
            },
            {
                "station_id": 2,
                "name": "Milano Centrale",
                "city": "Milano",
                "country_code": "IT",
                "created_at": "2025-05-15T10:05:00.000Z",
                "updated_at": "2025-05-15T10:05:00.000Z"
            }
        ],
        "totalStations": 2,
        "limit": 10,
        "offset": 0
    }
    ```
* **Risposte di Errore:**
    * `400 Bad Request`: Se i parametri di query non sono validi (es. `limit` non è un numero).
        ```json
        {
            "success": false,
            "message": "Validation failed.",
            "errors": [
                {
                    "field": "limit",
                    "message": "Limit must be an integer between 1 and 100."
                }
            ]
        }
        ```
    * `500 Internal Server Error`: Errore generico del server.
        ```json
        {
            "success": false,
            "message": "Internal server error retrieving stations."
        }
        ```

---

#### 4.3.1.2 Crea Nuova Stazione

* **Endpoint:** `POST /api/v1/stations`
* **Descrizione:** Crea una nuova stazione nel sistema.
* **Header Richiesti:**
    * `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "name": "Napoli Centrale",
        "city": "Napoli",
        "country_code": "IT"
    }
    ```
    * **Campi:**
        * `name` (String, obbligatorio, unico): Nome della stazione (min 2, max 255 caratteri).
        * `city` (String, opzionale): Città della stazione (max 100 caratteri).
        * `country_code` (String, opzionale): Codice paese a 2 caratteri (es. "IT").
* **Risposta di Successo (201 Created):**
    ```json
    {
        "success": true,
        "station": {
            "station_id": 3,
            "name": "Napoli Centrale",
            "city": "Napoli",
            "country_code": "IT",
            "created_at": "2025-05-16T12:00:00.000Z",
            "updated_at": "2025-05-16T12:00:00.000Z"
        }
    }
    ```
* **Risposte di Errore:**
    * `400 Bad Request`: Dati di input non validi.
        ```json
        {
            "success": false,
            "message": "Validation failed.",
            "errors": [
                {
                    "field": "name",
                    "message": "Station name is required."
                },
                {
                    "field": "name",
                    "message": "Station name must be between 2 and 255 characters long."
                }
            ]
        }
        ```
    * `409 Conflict`: Se una stazione con lo stesso nome esiste già.
        ```json
        {
            "success": false,
            "message": "Station with name \"Napoli Centrale\" already exists."
        }
        ```
    * `500 Internal Server Error`.

---

#### 4.3.1.3 Recupera Dettagli Stazione Specifica

* **Endpoint:** `GET /api/v1/stations/:stationId`
* **Descrizione:** Recupera i dettagli di una stazione specifica in base al suo ID.
* **Parametri Path:**
    * `stationId` (Integer, obbligatorio): ID della stazione da recuperare.
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "station": {
            "station_id": 1,
            "name": "Roma Termini",
            "city": "Roma",
            "country_code": "IT",
            "created_at": "2025-05-15T10:00:00.000Z",
            "updated_at": "2025-05-15T10:00:00.000Z"
        }
    }
    ```
* **Risposte di Errore:**
    * `400 Bad Request`: Se `stationId` non è un intero valido.
        ```json
        {
            "success": false,
            "message": "Validation failed.",
            "errors": [
                {
                    "field": "stationId",
                    "message": "Station ID must be a positive integer."
                }
            ]
        }
        ```
    * `404 Not Found`: Se la stazione con l'ID specificato non esiste.
        ```json
        {
            "success": false,
            "message": "Station not found."
        }
        ```
    * `500 Internal Server Error`.

---

#### 4.3.1.4 Aggiorna Stazione Esistente

* **Endpoint:** `PUT /api/v1/stations/:stationId`
* **Descrizione:** Aggiorna i dettagli di una stazione esistente. Vengono aggiornati solo i campi forniti nel corpo della richiesta.
* **Parametri Path:**
    * `stationId` (Integer, obbligatorio): ID della stazione da aggiornare.
* **Header Richiesti:**
    * `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "name": "Roma Tiburtina",
        "city": "Roma"
    }
    ```
    * **Campi (tutti opzionali, almeno uno richiesto):**
        * `name` (String, unico): Nuovo nome della stazione.
        * `city` (String): Nuova città.
        * `country_code` (String): Nuovo codice paese.
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "station": {
            "station_id": 1,
            "name": "Roma Tiburtina",
            "city": "Roma",
            "country_code": "IT", // Assumendo che fosse già IT
            "created_at": "2025-05-15T10:00:00.000Z",
            "updated_at": "2025-05-16T14:30:00.000Z" // updated_at si aggiorna
        }
    }
    ```
* **Risposte di Errore:**
    * `400 Bad Request`: Dati di input non validi o nessun campo fornito per l'aggiornamento.
    * `404 Not Found`: Se la stazione con l'ID specificato non esiste.
    * `409 Conflict`: Se il nuovo nome fornito è già utilizzato da un'altra stazione.
    * `500 Internal Server Error`.

---

#### 4.3.1.5 Cancella Stazione Esistente

* **Endpoint:** `DELETE /api/v1/stations/:stationId`
* **Descrizione:** Cancella una stazione esistente. Eventuali entità dipendenti (es. binari, fermate di percorsi) potrebbero essere cancellate a cascata.
* **Parametri Path:**
    * `stationId` (Integer, obbligatorio): ID della stazione da cancellare.
* **Risposta di Successo (204 No Content):**
    * Nessun corpo nella risposta.
* **Risposte di Errore:**
    * `400 Bad Request`: Se `stationId` non è un intero valido.
    * `404 Not Found`: Se la stazione con l'ID specificato non esiste.
    * `500 Internal Server Error`.

---

### 4.3.2. Treni (`/trains`)

Endpoint per la gestione delle informazioni generali dei treni.

#### 4.3.2.1 Recupera Lista Treni

* **Endpoint:** `GET /api/v1/trains`
* **Descrizione:** Recupera una lista di tutti i treni.
* **Parametri Query Opzionali:** `limit`, `offset`, `sortBy` (campi di `Train`), `order`.
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "trains": [
            {
                "train_id": "FR9650",
                "type": "Frecciarossa",
                "operator": "Trenitalia",
                "created_at": "2025-05-16T10:00:00.000Z",
                "updated_at": "2025-05-16T10:00:00.000Z"
            }
        ],
        "totalTrains": 1,
        "limit": 10,
        "offset": 0
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `500 Internal Server Error`.

---

#### 4.3.2.2 Crea Nuovo Treno

* **Endpoint:** `POST /api/v1/trains`
* **Descrizione:** Crea un nuovo treno.
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "train_id": "IC605",
        "type": "Intercity",
        "operator": "Trenitalia"
    }
    ```
    * **Campi:**
        * `train_id` (String, obbligatorio, unico): Numero identificativo del treno.
        * `type` (String, opzionale): Tipo di treno (es. "Regionale", "Alta Velocità").
        * `operator` (String, opzionale): Operatore ferroviario.
        * `last_position` (String, opzionale): 5 caratteri per indicare l'ultima posizione in cui si trova il treno (es: CPLE).
* **Risposta di Successo (201 Created):**
    ```json
    {
        "success": true,
        "train": {
            "train_id": "IC605",
            "type": "Intercity",
            "operator": "Trenitalia",
            "last_position": null,
            "created_at": "2025-05-16T11:00:00.000Z",
            "updated_at": "2025-05-16T11:00:00.000Z"
        }
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `409 Conflict` (per `train_id` duplicato), `500 Internal Server Error`.

---

#### 4.3.2.3 Recupera Dettagli Treno Specifico

* **Endpoint:** `GET /api/v1/trains/:trainId`
* **Descrizione:** Recupera i dettagli di un treno specifico.
* **Parametri Path:** `trainId` (Integer, obbligatorio).
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "train": {
            "train_id": "IC605",
            "type": "Intercity",
            "operator": "Trenitalia",
            "last_position": null,
            "created_at": "2025-05-16T11:00:00.000Z",
            "updated_at": "2025-05-16T11:00:00.000Z"
        }
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

#### 4.3.2.4 Aggiorna Treno Esistente

* **Endpoint:** `PUT /api/v1/trains/:trainId`
* **Descrizione:** Aggiorna i dettagli di un treno esistente.
* **Parametri Path:** `trainId` (Integer, obbligatorio).
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "type": "Intercity Notte",
        "operator": "TreniSbaglia"
    }
    }
    ```
* **Risposta di Successo (200 OK):**
  ```json
    {
        "success": true,
        "train": {
            "train_id": "IC605",
            "type": "Intercity Notte",
            "operator": "TreniSbaglia",
            "last_position": null, // Assumendo già che fosse null
            "created_at": "2025-05-16T11:00:00.000Z",
            "updated_at": "2025-05-17T11:00:00.000Z" // updated_at si aggiorna
        }
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `409 Conflict` (per `train_number` duplicato se modificato), `500 Internal Server Error`.

---

#### 4.3.2.5 Cancella Treno Esistente

* **Endpoint:** `DELETE /api/v1/trains/:trainId`
* **Descrizione:** Cancella un treno esistente. Le fermate associate in `TrainRoute` verranno cancellate a cascata.
* **Parametri Path:** `trainId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

### 4.3.3 Percorsi/Fermate dei Treni (`TrainRoute`)

Endpoint per gestire le singole fermate (tratte) dei percorsi dei treni.

#### 4.3.3.1 Aggiungi Fermata a un Treno

* **Endpoint:** `POST /api/v1/trains/:trainId/route-stops`
* **Descrizione:** Aggiunge una nuova fermata (tratta) al percorso di un treno specifico.
* **Parametri Path:** `trainId` (Integer, obbligatorio).
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "from_station_id": 1,
        "to_station_id": 2, 
        "sequence_number": 1,
        "platform_id": 5,
        "scheduled_arrival_time": "2025-12-01T10:00:00Z",
        "scheduled_departure_time": "2025-12-01T10:05:00Z",
        "status": "SCHEDULED",
        "notes": "Prima fermata del treno X"
    }
    ```

    * **Campi:**
        * `from_station_id` (int, obbligatorio, FK di Station): ID della stazione di partenza della tratta.
        * `to_station_id` (int, obbligatorio, FK di Station): ID della stazione di arrivo della tratta (stazione della fermata).
        * `sequence_number` (int, obbligatorio, unico per il treno): Numero di sequenza della tratta del treno.
        * `platform_id` (int, opzionale, FK di Platform)): ID del binario nella to_station_id.
        * `scheduled_arrival_time` (Date, opzionale): Ora prevista di arrivo della tratta.
        * `scheduled_departure_time` (Date, opzionale): Ora prevista di partenza della tratta.
        * `status` (ENUM, opzionale, default 'SCHEDULED'): Stato della tratta.
        * `notes` (String, opzionale): Commenti opzionali.
* **Risposta di Successo (201 Created):**
    ```json
    {
        "success": true,
        "stop": {
            "route_stop_id": 4,
            "train_id": "IC605",
            "from_station_id": 1,
            "to_station_id": 2,
            "platform_id": 5,
            "sequence_number": 1,
            "scheduled_arrival_time": "2025-12-01T10:00:00.000Z",
            "scheduled_departure_time": "2025-12-01T10:05:00.000Z",
            "actual_arrival_time": null,
            "actual_departure_time": null,
            "status": "SCHEDULED",
            "delay_arrival_minutes": 0,
            "delay_departure_minutes": 0,
            "notes": "Prima fermata del treno X",
            "created_at": "2025-06-02T08:49:55.684Z",
            "updated_at": "2025-06-02T08:49:55.684Z"
        }
    }
    ```
* **Risposte di Errore:** `400 Bad Request` (dati non validi), `404 Not Found` (se `trainId`, `from_station_id`, `to_station_id` o `platform_id` non esistono), `409 Conflict` (es. `sequence_number` duplicato per lo stesso treno), `500 Internal Server Error`.

---

#### 4.3.3.2 Recupera Fermate di un Treno

* **Endpoint:** `GET /api/v1/trains/:trainId/route-stops`
* **Descrizione:** Recupera tutte le fermate (tratte) per un treno specifico, ordinate per `sequence_number`.
* **Parametri Path:** `trainId` (Integer, obbligatorio).
* **Parametri Query Opzionali:** `sortBy` (campi di `TrainRoute`), `order`.
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "train_id": "IC605",
        "route_stops": [
            {
                "route_stop_id": 4,
                "train_id": "IC605",
                "from_station_id": 1,
                "to_station_id": 2,
                "platform_id": 5,
                "sequence_number": 1,
                "scheduled_arrival_time": "2025-12-01T10:00:00.000Z",
                "scheduled_departure_time": "2025-12-01T10:05:00.000Z",
                "actual_arrival_time": null,
                "actual_departure_time": null,
                "status": "SCHEDULED",
                "delay_arrival_minutes": 0,
                "delay_departure_minutes": 0,
                "notes": "Prima fermata del treno X",
                "created_at": "2025-06-02T08:49:55.684Z",
                "updated_at": "2025-06-02T08:49:55.684Z"
            },
            {
                "route_stop_id": 5,
                "train_id": "IC605",
                "from_station_id": 2,
                "to_station_id": 1,
                "platform_id": 5,
                "sequence_number": 2,
                "scheduled_arrival_time": "2025-12-01T10:00:00.000Z",
                "scheduled_departure_time": "2025-12-01T10:05:00.000Z",
                "actual_arrival_time": null,
                "actual_departure_time": null,
                "status": "SCHEDULED",
                "delay_arrival_minutes": 0,
                "delay_departure_minutes": 0,
                "notes": "Prima fermata del treno X",
                "created_at": "2025-06-02T08:50:51.746Z",
                "updated_at": "2025-06-02T08:50:51.746Z"
            }
        ],
        "count": 2
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found` (se `trainId` non esiste), `500 Internal Server Error`.

---

#### 4.3.3.3 Aggiorna Dettagli Fermata

* **Endpoint:** `PUT /api/v1/route-stops/:routeStopId`
* **Descrizione:** Aggiorna i dettagli di una specifica fermata del percorso. Usato per aggiornare orari, stato, binario, ritardi, ecc.
* **Parametri Path:** `routeStopId` (Integer, obbligatorio).
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "status": "ARRIVED",
        "actual_arrival_time": "2025-12-01T10:02:00Z",
        "delay_arrival_minutes": 2,
        "platform_id": 6
    }
    ```
* **Risposta di Successo (200 OK):**
  ```json
  {
    "success": true,
    "stop": {
        "route_stop_id": 4,
        "train_id": "IC605",
        "from_station_id": 1,
        "to_station_id": 2,
        "platform_id": 6,
        "sequence_number": 1,
        "scheduled_arrival_time": "2025-12-01T10:00:00.000Z",
        "scheduled_departure_time": "2025-12-01T10:05:00.000Z",
        "actual_arrival_time": "2025-12-01T10:02:00.000Z",
        "actual_departure_time": null,
        "status": "ARRIVED",
        "delay_arrival_minutes": 2,
        "delay_departure_minutes": 0,
        "notes": "Prima fermata del treno X",
        "created_at": "2025-06-02T08:49:55.684Z",
        "updated_at": "2025-06-02T08:53:44.423Z"
        }
    }
  ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found` (se `routeStopId` o `platform_id` fornito non esistono), `500 Internal Server Error`.

---

#### 4.3.3.4 Cancella Fermata

* **Endpoint:** `DELETE /api/v1/route-stops/:routeStopId`
* **Descrizione:** Cancella una specifica fermata del percorso.
* **Parametri Path:** `routeStopId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

#### 4.3.3.5 Assegna Miglior Binario a una Fermata

* **Endpoint:** `POST /api/v1/route-stops/:routeStopId/assign-best-platform`
* **Descrizione:** Il sistema calcola e assegna il miglior binario disponibile (nella `to_station_id` della fermata) alla fermata specificata. Aggiorna il `platform_id` della fermata in `TrainRoute` e lo stato del binario in `Platform` a 'OCCUPIED'.
* **Parametri Path:** `routeStopId` (Integer, obbligatorio).
* **Corpo Richiesta:** Nessuno.
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "message": "Miglior binario calcolato e assegnato (o confermato) per la fermata 4.",
        "stop": {
            "route_stop_id": 4,
            "train_id": "IC605",
            "from_station_id": 1,
            "to_station_id": 2,
            "platform_id": 11,
            "sequence_number": 1,
            "scheduled_arrival_time": "2025-12-01T10:00:00.000Z",
            "scheduled_departure_time": "2025-12-01T10:05:00.000Z",
            "actual_arrival_time": "2025-12-01T10:02:00.000Z",
            "actual_departure_time": null,
            "status": "ARRIVED",
            "delay_arrival_minutes": 2,
            "delay_departure_minutes": 0,
            "notes": "Prima fermata del treno X",
            "created_at": "2025-06-02T08:49:55.684Z",
            "updated_at": "2025-06-02T08:56:30.864Z"
            }
    }
    ```
* **Risposte di Errore:**
    * `404 Not Found`: Se `routeStopId` non esiste.
    * `409 Conflict`: Se nessun binario è disponibile nella stazione di destinazione.
        ```json
        {
            "success": false,
            "message": "No available platform at station 2 for route stop 308."
        }
        ```
    * `500 Internal Server Error`.

---

### 4.3.4 Binari (`Platform`)

Endpoint per la gestione dei binari all'interno delle stazioni e per operazioni dirette sui binari.

#### 4.3.4.1 Crea Nuovo Binario per una Stazione

* **Endpoint:** `POST /api/v1/stations/:stationId/platforms`
* **Descrizione:** Crea un nuovo binario associato a una stazione specifica.
* **Parametri Path:** `stationId` (Integer, obbligatorio).
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "platform_number": "1A",
        "status": "AVAILABLE" // Opzionale, default 'AVAILABLE'
    }
    ```
* **Risposta di Successo (201 Created):**
    ```json
    {
        "success": true,
        "platform": {
            "platform_id": 12,
            "station_id": 2,
            "platform_number": "6",
            "status": "AVAILABLE",
            "created_at": "2025-06-02T08:58:21.628Z",
            "updated_at": "2025-06-02T08:58:21.628Z",
            "current_train_id": null
        }
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found` (se `stationId` non esiste), `409 Conflict` (se `platform_number` è duplicato per quella stazione), `500 Internal Server Error`.

---

#### 4.3.4.2 Recupera Binari di una Stazione

* **Endpoint:** `GET /api/v1/stations/:stationId/platforms`
* **Descrizione:** Recupera tutti i binari per una stazione specifica.
* **Parametri Path:** `stationId` (Integer, obbligatorio).
* **Parametri Query Opzionali:** `limit`, `offset`, `sortBy` (campi di `Platform`), `order`, `status` (filtro per stato del binario).
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "station_id": 1,
        "platforms": [
            {
                "platform_id": 1,
                "station_id": 1,
                "platform_number": "1",
                "status": "AVAILABLE",
                "current_train_id": null,
                "created_at": "2025-05-31T16:43:51.329Z",
                "updated_at": "2025-05-31T16:43:51.329Z"
            },
            {
                "platform_id": 3,
                "station_id": 1,
                "platform_number": "10",
                "status": "MAINTENANCE",
                "current_train_id": null,
                "created_at": "2025-05-31T16:43:51.329Z",
                "updated_at": "2025-05-31T16:43:51.329Z"
            },
            {
                "platform_id": 2,
                "station_id": 1,
                "platform_number": "2 OVEST",
                "status": "AVAILABLE",
                "current_train_id": null,
                "created_at": "2025-05-31T16:43:51.329Z",
                "updated_at": "2025-05-31T16:43:51.329Z"
            }
        ],
        "totalPlatforms": 3,
        "limit": 10,
        "offset": 0
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found` (se `stationId` non esiste), `500 Internal Server Error`.

---

#### 4.3.4.3 Recupera Dettagli Binario Specifico

* **Endpoint:** `GET /api/v1/platforms/:platformId`
* **Descrizione:** Recupera i dettagli di un binario specifico.
* **Parametri Path:** `platformId` (Integer, obbligatorio).
* **Risposta di Successo (200 OK):**
  ```json
    {
        "success": true,
        "platform": {
            "platform_id": 1,
            "station_id": 1,
            "platform_number": "1",
            "status": "AVAILABLE",
            "created_at": "2025-05-31T16:43:51.329Z",
            "updated_at": "2025-05-31T16:43:51.329Z",
            "current_train_id": null
        }
    }
  ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

#### 4.3.4.4 Aggiorna Binario Esistente

* **Endpoint:** `PUT /api/v1/platforms/:platformId`
* **Descrizione:** Aggiorna i dettagli di un binario esistente.
* **Parametri Path:** `platformId` (Integer, obbligatorio).
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "platform_number": "1 Est",
        "status": "MAINTENANCE",
        "current_train_id": "IC605"
    }
    ```
* **Risposta di Successo (200 OK):**
  ```json
    {
        "success": true,
        "platform": {
            "platform_id": 1,
            "station_id": 1,
            "platform_number": "1 Est",
            "status": "MAINTENANCE",
            "created_at": "2025-05-31T16:43:51.329Z",
            "updated_at": "2025-06-02T09:01:38.231Z",
            "current_train_id": "IC605"
        }
    }
  ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found` (se `platformId` o `current_train_id` fornito non esistono), `409 Conflict` (se `platform_number` aggiornato è duplicato), `500 Internal Server Error`.

---

#### 4.3.4.5 Cancella Binario Esistente

* **Endpoint:** `DELETE /api/v1/platforms/:platformId`
* **Descrizione:** Cancella un binario esistente. Le `TrainRoute` che referenziano questo binario avranno il loro `platform_id` impostato a `NULL` (a causa di `ON DELETE SET NULL`).
* **Parametri Path:** `platformId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

#### 4.3.4.6 Assegna Treno a un Binario

* **Endpoint:** `POST /api/v1/platforms/:platformId/assign-train`
* **Descrizione:** Assegna un treno a un binario specifico. Imposta `current_train_id` e cambia lo `status` del binario a 'OCCUPIED'.
* **Parametri Path:** `platformId` (Integer, obbligatorio).
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "train_id": "FR9650"
    }
    ```
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "message": "Train ID FR9650 assigned to platform ID 2.",
        "platform": {
            "platform_id": 2,
            "station_id": 1,
            "platform_number": "2 OVEST",
            "status": "OCCUPIED",
            "created_at": "2025-05-31T16:43:51.329Z",
            "updated_at": "2025-06-02T09:04:02.609Z",
            "current_train_id": "FR9650"
        }
    }
    ```
* **Risposte di Errore:** `400 Bad Request` (se `train_id` mancante o non valido), `404 Not Found` (se `platformId` o `train_id` non esistono), `409 Conflict` (se il binario non è disponibile o è già occupato), `500 Internal Server Error`.

---

#### 4.3.4.7 Libera un Binario

* **Endpoint:** `POST /api/v1/platforms/:platformId/release`
* **Descrizione:** Libera un binario specifico, impostando `current_train_id` a `null` e `status` a `AVAILABLE`.
* **Parametri Path:** `platformId` (Integer, obbligatorio).
* **Corpo Richiesta:** Nessuno.
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "message": "Platform ID 2 released.",
        "platform": {
            "platform_id": 2,
            "station_id": 1,
            "platform_number": "2 OVEST",
            "status": "AVAILABLE",
            "created_at": "2025-05-31T16:43:51.329Z",
            "updated_at": "2025-06-02T09:05:52.950Z",
            "current_train_id": null
        }
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

### 4.3.5 Annunci (`/announcements`)

Endpoint per la gestione degli annunci della stazione.

#### 4.3.5.1 Recupera Lista Annunci

* **Endpoint:** `GET /api/v1/announcements`
* **Descrizione:** Recupera una lista di tutti gli annunci.
* **Parametri Query Opzionali:** `limit`, `offset`, `sortBy` (campi di `Announcement`), `order`, `station_id`, `is_active`, `message_type`, `active_now`.
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "announcements": [
            {
                "announcement_id": 1,
                "station_id": 1,
                "message_type": "ALERT",
                "message_content_it": "Il treno 123 è in ritardo di 10 minuti.",
                "is_active": true,
                "valid_from": "2025-05-16T15:00:00.000Z",
                "valid_until": "2025-05-16T16:00:00.000Z",
                "created_at": "2025-06-02T09:07:29.156Z",
                "updated_at": "2025-06-02T09:07:29.156Z"
            }
        ],
        "totalAnnouncements": 1,
        "limit": 10,
        "offset": 0
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `500 Internal Server Error`.

---

#### 4.3.5.2 Crea Nuovo Annuncio

* **Endpoint:** `POST /api/v1/announcements`
* **Descrizione:** Crea un nuovo annuncio.
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "message_content_it": "Il treno 123 è in ritardo di 10 minuti.",
        "station_id": 1,
        "message_type": "ALERT",
        "is_active": true,
        "valid_from": "2025-05-16T15:00:00Z",
        "valid_until": "2025-05-16T16:00:00Z"
    }
    ```

    * **Campi:**
      * `message_content_it` (String, obbligatorio): Testo dell'annuncio.
      * `station_id` (int, opzionale, FK di station): ID della stazione dell'annuncio.
      * `message_type` (ENUM, obbligatorio, default 'INFO'): Tipo di messaggio dell'annuncio.
      * `is_active` (Boolean, obbligatorio, default true): Indica se l'annuncio è attivo o meno.
      * `valid_from` (Date, opzionale): Data di inizio validità dell'annuncio.
      * `valid_until` (Date, opzionale): Data di fine validità dell'annuncio.

* **Risposta di Successo (201 Created):** (Oggetto annuncio creato)
* **Risposte di Errore:** `400 Bad Request` (dati non validi, es. `message_type` non valido, `station_id` non esistente se fornito), `500 Internal Server Error`.

---

#### 4.3.5.3 Recupera Dettagli Annuncio Specifico

* **Endpoint:** `GET /api/v1/announcements/:announcementId`
* **Descrizione:** Recupera i dettagli di un annuncio specifico.
* **Parametri Path:** `announcementId` (Integer, obbligatorio).
* **Risposta di Successo (200 OK):**
  ```json
  {
    "success": true,
    "announcement": {
        "announcement_id": 1,
        "station_id": 1,
        "message_type": "ALERT",
        "message_content_it": "Il treno 123 è in ritardo di 10 minuti.",
        "is_active": true,
        "valid_from": "2025-05-16T15:00:00.000Z",
        "valid_until": "2025-05-16T16:00:00.000Z",
        "created_at": "2025-06-02T09:07:29.156Z",
        "updated_at": "2025-06-02T09:07:29.156Z"
        }
    }
  ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

#### 4.3.5.4 Aggiorna Annuncio Esistente

* **Endpoint:** `PUT /api/v1/announcements/:announcementId`
* **Descrizione:** Aggiorna i dettagli di un annuncio esistente.
* **Parametri Path:** `announcementId` (Integer, obbligatorio).
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):** (Solo i campi da aggiornare)
    ```json
    {
        "message_content_it": "Correzione: Il treno 123 è in ritardo di 15 minuti.",
        "is_active": true
    }
    ```
* **Risposta di Successo (200 OK):**
  ```json
  {
    "success": true,
    "announcement": {
        "announcement_id": 1,
        "station_id": 1,
        "message_type": "ALERT",
        "message_content_it": "Correzione: Il treno 123 è in ritardo di 15 minuti.",
        "is_active": true,
        "valid_from": "2025-05-16T15:00:00.000Z",
        "valid_until": "2025-05-16T16:00:00.000Z",
        "created_at": "2025-06-02T09:07:29.156Z",
        "updated_at": "2025-06-02T09:12:17.819Z"
        }
    }
  ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

#### 4.3.5.5 Cancella Annuncio Esistente

* **Endpoint:** `DELETE /api/v1/announcements/:announcementId`
* **Descrizione:** Cancella un annuncio esistente.
* **Parametri Path:** `announcementId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---
### 4.3.6 Passaggi a Livello (`/level-crossings`)

Endpoint per la gestione dei passaggi a livello.

#### 4.3.6.1 Recupera Lista Passaggi a Livello

* **Endpoint:** `GET /api/v1/level-crossings`
* **Descrizione:** Recupera una lista di tutti i passaggi a livello.
* **Parametri Query Opzionali:**
    * `limit` (Integer, default: 10): Numero massimo di elementi.
    * `offset` (Integer, default: 0): Offset per paginazione.
    * `sortBy` (String, default: 'name'): Campo per ordinamento. Valori consentiti: `level_crossing_id`, `name`, `current_status`, `last_status_change_at`.
    * `order` (String, default: 'ASC'): Direzione ordinamento (`ASC`, `DESC`).
    * `status` (String): Filtra per stato specifico (es. 'OPEN', 'CLOSED').
* **Risposta di Successo (200 OK):**
    ```json
    {
        "success": true,
        "levelCrossings": [
            {
                "level_crossing_id": 1,
                "name": "PL_KM10_LineaPrincipale",
                "description": "Passaggio a livello al chilometro 10 della linea principale",
                "current_status": "OPEN",
                "last_status_change_at": "2025-05-31T16:43:51.330Z",
                "created_at": "2025-05-31T16:43:51.330Z",
                "updated_at": "2025-05-31T16:43:51.330Z"
            },
            {
                "level_crossing_id": 2,
                "name": "PL_StazioneMerci",
                "description": "Passaggio a livello ingresso area merci della stazione X",
                "current_status": "CLOSED",
                "last_status_change_at": "2025-05-31T16:43:51.331Z",
                "created_at": "2025-05-31T16:43:51.331Z",
                "updated_at": "2025-05-31T16:43:51.331Z"
            }
        ],
        "totalLevelCrossings": 2,
        "limit": 10,
        "offset": 0
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `500 Internal Server Error`.

---

#### 4.3.6.2 Crea Nuovo Passaggio a Livello

* **Endpoint:** `POST /api/v1/level-crossings`
* **Descrizione:** Crea un nuovo passaggio a livello.
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "name": "PL_StazioneLecce",
        "description": "PL ingresso Stazione Lecce",
        "current_status": "CLOSED"
    }
    ```
    * **Campi:**
        * `name` (String, obbligatorio, unico): Nome del passaggio a livello.
        * `description` (String, opzionale): Descrizione.
        * `current_status` (String, opzionale): Stato iniziale (valori da ENUM).
* **Risposta di Successo (201 Created):**
    ```json
    {
        "success": true,
        "levelCrossing": {
            "level_crossing_id": 3,
            "name": "PL_StazioneLecce",
            "description": "PL ingresso Stazione Lecce",
            "current_status": "CLOSED",
            "last_status_change_at": "2025-06-02T09:19:39.380Z",
            "created_at": "2025-06-02T09:19:39.380Z",
            "updated_at": "2025-06-02T09:19:39.380Z"
        }
    }
    ```
* **Risposte di Errore:** `400 Bad Request`, `409 Conflict` (per `name` duplicato), `500 Internal Server Error`.

---

#### 4.3.6.3 Recupera Dettagli Passaggio a Livello Specifico

* **Endpoint:** `GET /api/v1/level-crossings/:lcId`
* **Descrizione:** Recupera i dettagli di un passaggio a livello specifico.
* **Parametri Path:** `lcId` (Integer, obbligatorio).
* **Risposta di Successo (200 OK):** (Oggetto passaggio a livello)
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

#### 4.3.6.4 Aggiorna Passaggio a Livello Esistente

* **Endpoint:** `PUT /api/v1/level-crossings/:lcId`
* **Descrizione:** Aggiorna i dettagli di un passaggio a livello.
* **Parametri Path:** `lcId` (Integer, obbligatorio).
* **Header Richiesti:** `Content-Type: application/json`
* **Corpo Richiesta (Esempio):**
    ```json
    {
        "description": "Descrizione aggiornata",
        "current_status": "OUT_OF_ORDER"
    }
    ```
* **Risposta di Successo (200 OK):**
  ```json
  {
    "success": true,
    "levelCrossing": {
        "level_crossing_id": 3,
        "name": "PL_StazioneLecce",
        "description": "PL ingresso Stazione Lecce in manutenzione",
        "current_status": "OUT_OF_ORDER",
        "last_status_change_at": "2025-06-02T09:23:41.204Z", // last_status_change_at si aggiorna quando viene aggiornato il current_status
        "created_at": "2025-06-02T09:19:39.380Z",
        "updated_at": "2025-06-02T09:23:41.204Z" // updated_at si aggiorna 
        }
    }
  ```
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `409 Conflict` (per `name` duplicato se modificato), `500 Internal Server Error`.

---

#### 4.3.6.5 Cancella Passaggio a Livello Esistente

* **Endpoint:** `DELETE /api/v1/level-crossings/:lcId`
* **Descrizione:** Cancella un passaggio a livello.
* **Parametri Path:** `lcId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

# 5.Database Relazionale

## EER Model

![EER Model](./images/eer_model.png)

## Dizionario dei Dati

Il dizionario dei dati fornisce dettagli su ciascun attributo delle tabelle.

**Enum: TRAIN_ROUTE_STATUS**

| Nome Attributo |
| :------------- | 
| `SCHEDULED`   |
| `ON_TIME`         |
| `DELAYED`         |
| `CANCELLED` |
| `ARRIVED`   |
| `DEPARTED`         |
| `APPROACHING`         |
| `BOARDING` |

**Enum: ANNOUNCEMENT_MESSAGE_TYPE**

| Nome Attributo |
| :------------- | 
| `INFO`   |
| `WARNING`         |
| `ALERT`         |
| `UPDATE` |
| `CANCELLATION`   |
| `SERVICE`         |

**Enum: LEVEL_CROSSING_STATUS**

| Nome Attributo |
| :------------- | 
| `OPEN`   |
| `CLOSED`         |
| `CLOSING`         |
| `OPENING` |
| `OUT_OF_ORDER`   |

**Entità: Station**

| Nome Attributo | Tipo Dati Generico | Descrizione                                     | Vincoli                               |
| :------------- | :----------------- | :---------------------------------------------- | :------------------------------------ |
| `station_id`   | int                | Identificativo univoco della stazione.          | PK, Non Nullo                         |
| `name`         | String             | Nome della stazione.                            | UQ, Non Nullo, Max 255 caratteri      |
| `city`         | String             | Città in cui si trova la stazione.              | Max 100 caratteri                     |
| `country_code` | String             | Codice del paese (es. "IT", "FR").              | Max 2 caratteri                       |

**Entità: Platform**

| Nome Attributo     | Tipo Dati Generico | Descrizione                                                                    | Vincoli                                                                |
| :----------------- | :----------------- | :----------------------------------------------------------------------------- | :--------------------------------------------------------------------- |
| `platform_id`      | int                | Identificativo univoco del binario.                               | PK, Non Nullo                                                          |
| `station_id`       | int                | Identificativo della stazione a cui appartiene il binario.                     | FK (Station.station_id), Non Nullo                                     |
| `platform_number`  | String              | Numero o identificativo del binario all'interno della stazione (es. "1", "2A"). | UQ (`station_id`, `platform_number`), Max 10 caratteri |
| `status`           | String              | Stato attuale del binario.                 |                  Max 50 caratteri                                                      |
| `current_train_id` | int      | Identificativo del treno che attualmente occupa il binario.                    | FK (Train.train_id), Può essere Nullo                                  |

**Entità: Train**

| Nome Attributo  | Tipo Dati Generico   | Descrizione                                                         | Vincoli       |
| :-------------- | :------------------- | :------------------------------------------------------------------ | :------------ |
| `train_id`      | String               | Identificativo univoco del treno.                                   | PK, Non Nullo, Max 7 caratteri |
| `type`          | String               | Tipologia di treno (es. "Alta Velocità", "Regionale").               |        Max 100 caratteri       |
| `operator`      | String                | Operatore ferroviario (es. "Trenitalia", "SNCF").                   |   Max 100 caratteri            |
| `last_position` | String  | Ultima posizione nota del treno (es. nome CP stazione).    |  Max 5 caratteri             |

**Entità: Announcement**

| Nome Attributo    | Tipo Dati Generico | Descrizione                                                              | Vincoli         |
| :---------------- | :----------------- | :----------------------------------------------------------------------- | :-------------- |
| `announcement_id` | int      | Identificativo univoco dell'annuncio.                                    | PK, Non Nullo   |
| `station_id`       | int                | Identificativo della stazione a cui appartiene l'annuncio.                     | FK (Station.station_id), Può essere Nullo  
| `message_type`    | Enum              | Tipo di messaggio.         |    ANNOUNCEMENT_MESSAGE_TYPE             |
| `is_active`       | Boolean           | Indica se l'annuncio è attualmente attivo.                   | Default = TRUE      |
| `valid_from`      | TimeStampTZ           | Data e ora di inizio validità dell'annuncio.                              | Default = CURRENT_TIMESTAMP       |
| `valid_until`     | TimeStampTZ          | Data e ora di fine validità dell'annuncio.                                | Può essere Nullo |

**Entità: LevelCrossing**

| Nome Attributo            | Tipo Dati Generico | Descrizione                                                              | Vincoli         |
| :------------------------ | :----------------- | :----------------------------------------------------------------------- | :-------------- |
| `level_crossing_id`       | int     | Identificativo univoco del passaggio a livello.                          | PK, Non Nullo   |
| `name`                    | String              | Nome o designazione del passaggio a livello.                             | Può essere Nullo|
| `description`             | String              | Descrizione aggiuntiva del passaggio a livello.                          | Può essere Nullo|
| `current_status`          | Enum              | Stato attuale del passaggio a livello. | LEVEL_CROSSING_STATUS, Non Nullo, Default = OPEN       |
| `last_status_change_at` | TimeStampTZ           | Data e ora dell'ultimo cambio di stato.                                  |        |

**Entità: TrainRoute**

| Nome Attributo             | Tipo Dati Generico | Descrizione                                                                      | Vincoli                               |
| :------------------------- | :----------------- | :------------------------------------------------------------------------------- | :------------------------------------ |
| `route_stop_id`            | int      | Identificativo univoco della fermata specifica nel percorso di un treno.          | PK, Non Nullo                         |
| `train_id`                 | int      | Identificativo del treno a cui questa fermata appartiene.                        | FK (Train.train_id), Non Nullo, UQ(train_id, sequence_number, from_station_id, to_station_id)        |
| `from_station_id`               | int      | Identificativo della stazione da dove parte il treno.                           | FK (Station.station_id), Non Nullo    |
| `station_id`               | int      | Identificativo della stazione dove avviene la fermata.                           | FK (Station.station_id), Non Nullo    |
| `platform_id`              | int      | Identificativo del binario previsto per la fermata.                              | FK (Platform.platform_id), Può essere Nullo |
| `sequence_number`          | int      | Numero progressivo della fermata nel percorso del treno (es. 1, 2, 3...).         | Non Nullo                             |
| `scheduled_arrival_time`   | TimeStampTZ           | Orario di arrivo previsto alla fermata.                                          | Può essere Nullo                      |
| `actual_arrival_time`      | TimeStampTZ           | Orario di arrivo effettivo alla fermata.                                         | Può essere Nullo                      |
| `scheduled_departure_time` | TimeStampTZ          | Orario di partenza previsto dalla fermata.                                       | Può essere Nullo                      |
| `actual_departure_time`    | TimeStampTZ          | Orario di partenza effettivo dalla fermata.                                      | Può essere Nullo                      |
| `status`                   | Enum              | Stato della fermata (es. "Prevista", "Completata", "Cancellata", "In ritardo").   | TRAIN_ROUTE_STATUS, Non Nullo, Default = SCHEDULED                            |
| `delay_arrival_minutes`    | int      | Minuti di ritardo all'arrivo (se applicabile).                                   | Può essere Nullo, Default = 0                      |
| `delay_departure_minutes`  | int      | Minuti di ritardo alla partenza (se applicabile).                                | Può essere Nullo, Default = 0                      |
| `notes`                    | Text              | Note aggiuntive relative a questa specifica fermata.                             | Può essere Nullo                      |


## Dizionario delle Relazioni

**Relazione: Station_Has_Platforms**

| Entità coinvolte            | Descrizione  | Cardinalità  |
| :------------------------- | :----------------- | :------------------------------------------------------------------------------- |
|Station, Platform | È una relazione identificante. Una stazione possiede uno o più binari; un binario appartiene esattamente a una stazione ed è identificato anche tramite essa.| Cardinalità (Station -> Platform) (0,N): Una Station può avere da 0 (se appena creata o senza binari definiti) a molte Platform. <br>  Cardinalità (Platform -> Station) (1,1): Una Platform deve appartenere esattamente a una Station. Questo è rafforzato dal vincolo NOT NULL sulla FK station_id in Platform.

**Relazione: Train_Makes_Stop**

| Entità coinvolte            | Descrizione  | Cardinalità  |
| :------------------------- | :----------------- | :------------------------------------------------------------------------------- |
| Train, TrainRoute | Un treno effettua una serie di fermate. | Cardinalità (Train -> TrainRoute) (0,N): Un Train può avere da 0 (se il percorso non è ancora definito o è un nuovo treno) a molte TrainRoute (fermate). <br>  Cardinalità (TrainRoute -> Train) (1,1): Una TrainRoute (fermata) deve appartenere esattamente a un Train. Rafforzato dal NOT NULL sulla FK train_id. La ON DELETE CASCADE assicura che le fermate vengano eliminate se il treno corrispondente è cancellato.

**Relazione: Stop_Occurs_At_Station**

| Entità coinvolte            | Descrizione  | Cardinalità  |
| :------------------------- | :----------------- | :------------------------------------------------------------------------------- |
| Station, TrainRoute | Una fermata di un treno avviene in una specifica stazione. | Cardinalità (Station -> TrainRoute) (0,N): Una Station può avere da 0 a molte TrainRoute (fermate). <br>  Cardinalità (TrainRoute -> Station) (1,1): Una TrainRoute (fermata) deve avvenire esattamente a una Station. Rafforzato dal NOT NULL sulla FK station_id. La ON DELETE CASCADE assicura che le informazioni sulla fermata in una stazione vengano eliminate se la stazione è cencallata. |

**Relazione Scheduled_On**

| Entità coinvolte            | Descrizione  | Cardinalità  |
| :------------------------- | :----------------- | :------------------------------------------------------------------------------- |
| Platform, TrainRoute | Una fermata di un treno può essere programmata su un binario specifico. | Cardinalità (Platform -> TrainRoute) (0,N): Una Platform può essere utilizzata da 0 a molte TrainRoute (fermate) nel tempo. <br>  Cardinalità (TrainRoute -> Platform) (0,1): Una TrainRoute (fermata) è assegnata a 0 o un Platform (la FK platform_id in TrainRoute è NULLABLE). La ON DELETE SET NULL sulla FK platform_id assicura che se un binario viene eliminato, la fermata non venga cancellata ma perda solo l'assegnazione del binario. |

**Relazione Platform_OccupiedBy_Train**

| Entità coinvolte            | Descrizione  | Cardinalità  |
| :------------------------- | :----------------- | :------------------------------------------------------------------------------- |
| Platform, Train | Una binario può essere attaulmente occupato da un treno. | Cardinalità (Platform -> Train) (0,1): Una Platform può essere occupata da 0 a un Train. <br>  Cardinalità (Train -> Platform) (0,1): Un Train può occupare 0 o un Platform. La FK current_train_id in Platform è NULLABLE. La ON DELETE SET NULL assicura che se un treno viene eliminato, il binario risulti semplicemente non occupato da quel treno. |

**Relazione: Station_Has_Announcement**

| Entità coinvolte            | Descrizione  | Cardinalità  |
| :------------------------- | :----------------- | :------------------------------------------------------------------------------- |
| Station, Announcement | Un annuncio può essere specifico per una stazione. | Cardinalità (Station -> Announcement) (0,N): Una Station può avere da 0 a molti Announcement. <br>  Cardinalità (Announcement -> Station) (0,1): Un Announcement può essere specifico per 0 o una Station (la FK station_id in Announcement è NULLABLE). La ON DELETE SET NULL sulla FK station_id permette agli annunci di diventare generali se la stazione di riferimento viene eliminata, o se sono creati come tali.

# 6.Gestione degli eventi dal campo

## Descrizione dei sensori utilizzati per rilevare gli eventi nel campo e inviarli alla simulazione.

I sensori utilizzati sono:

**Modulo RFID-RC522**
È un sensore in grado di leggere e scrivere carte RFID di tipo Mifare a 13,56 MHz. Per la comunicazione con Arduino sfrutta l'interfaccia SPI. Nell'ambito del nostro progetto è utilizzato per simulare dei trasponder che hanno l'obiettivo di leggere l'ID del treno dalla carta.

![Modulo RFID-RC522](./images/RFID-MFRC522.webp)


**Carta MIFARE 1K**
È un chip RFID costituito 16 settori di memoria.
Ogni settore contiene 4 blocchi da 16 byte. Il primo dei quattro blocchi contiene le chiavi che regolano l'accesso in scrittura e lettura per quel settore. La frequenza di comunicazione è di 13,56 MHz.

![Carta Mifare 1K](./images/Carta_Mifare_1K.jpg)

**Display LCD**
Permette di visualizzare un testo sfruttando i cristalli liquidi. Esistono display di dimensioni diverse, per questo progetto è stato utilizzato un display 16 x 2. Ogni carattere è rappresentato mediante una matrice 5 x 8, che consente anche di creare caratteri personalizzati. La comunicazione con Arduino avviene accedendo direttamente ai registri del display LCD.

![Display LCD](./images/display_lcd.png)

**Servomotore SM-S2309S**
Il servomotore è un attuatore in grado di ruotare in modo molto preciso. L'escursione della rotazione è compresa tra 0 e 180 gradi. Il movimento del servomotore è controllato tramite Arduino sfruttando uno dei pin PWM. Modulando la lunghezza dell'onda è possibile comunicare al servomotore l'angolo al quale deve portarsi.

![Servomotore SM-S2309S](./images/servomotore_sm_s2309s.jpg)


**Pulsanti**
I pulsanti permettono di aprire e chiudere un circuito elettrico.

![Pulsanti Arduino](./images/pulsanti_arduino.jpg)



## Descrizione dei nodi IoT che interfacciano i sensori

**Arduino Nano 33 IoT**
Arduino Nano 33 IoT è una scheda basata sul processore Arm Cortex-M0 32-bit SAMD21, che opera ad una tensione di 3.3 Volt. Grazie al suo modulo integrato u-blox NINA-W102 Wi-Fi, si distingue dalle altre schede Arduino, permettendo di collegarsi ad una rete WiFi o Bluetooth. Questa caratteristica lo rende perfetto per l'utilizzo come nodo IoT.

![Arduino Nano 33 IoT](./images/Arduino_Nano_33_IoT.png)
Questa è la schematica che rappresenta il nostro progetto con tutti i collegamenti presenti sul nostro Arduino Nano 33 IoT.

**Arduino UNO rev3**
Arduino UNO rev3 è una scheda basata sul microcontrollore ATmega328P, opera ad una tensione di 5 Volt. Presenta 14 pin digitali, di cui 6 PWM, e 6 pin per gli input analogici.

![Arduino UNO rev3](./images/Arduino_UNO_rev3.png)
Questa è la schematica che rappresenta il nostro progetto con tutti i collegamenti presenti sul nostro Arduino Uno Rev3.


## Descrizione degli sketch su microcontrollore

**Sketch Arduino Nano 33 IoT**

Le librerie utilizzate sono:
WiFiNINA.h per l'utilizzo del modulo WiFiNINA, integrato sulla scheda.
SPI.h e MRFC522.h per la comunicazione con il modulo RFID-RC522.
ArduinoJson.h per il parsing dei dati ricevuti dal server.

Lo sketch include anche un header 'secrets.h' nel quale sono contenute le credenziali per l'accesso alla rete Wifi.

```cpp
//Contenuto del file secrets.h
#define SECRET_SSID "SSID DEL WIFI"
#define SECRET_PASS "PASSWORD DELLA RETE WIFI"
```


Per l'utilizzo del modulo RFID, si parte dalla dichiarazione del modulo tra le variabili globali, indicando rispettivamente il pin SS (Slave Select) e il pin RST (Reset).

L' array trainBlock contiene i blocchi in cui sono inseriti gli Id dei treni all'interno della carta RFID, questo perché la simulazione dispone di una singola carta.

```cpp
//MODULO RFID
MFRC522 rfid(10, 2);
const byte trainBlocks[] = { 8, 9, 10, 12, 13, 14, 16, 17, 18 };
```



```cpp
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

```
L'array controlPointID rappresenta gli identificativi di ogni control point sul server.

```cpp
String controlPointID[] = { "CPLE", "CPLE2", "CPPL", "CPB1", "CPB2", "CPB3", "CPB4", "CPBT2", "CPBT" };
```

Nel setup si procede, inizializzando i pin come INPUT_PULLUP, poiché non sono state utilizzate resistenze di pull down. Ciò implica che il valore letto sarà LOW quando il pulsante verrà premuto.
La Serial1 è la seriale hardware dell'Arduino Nano e permette di comunicare i dati all'Arduino UNO.
Nella parte finale del setup si inizializza l'interfaccia SPI e il modulo RFID creato nelle variabili globali.

```cpp
void setup() {
  Serial.begin(9600);
  while (!Serial)
    ;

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
```

Il primo if nel loop verifica se è presente una nuova carta. In caso affermativo legge dalla carta l'ID del treno selezionato e manda una richiesta al server, indicando oltre all'ID del treno, l'ID del Nodo IoT che ha rilevato quella posizione.

Nella seconda parte del loop sono richiamate, dopo un certo intervallo di tempo, le funzioni per aggiornare lo stato del passaggio a livello sul server e quelle per ottenere le informazioni sui binari attualmente occupati, in modo che possano essere inviati ad Arduino UNO.

```cpp
void loop() {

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

  if (millis() - previousTimeLevelCrossing > 100) {
    sendLevelCrossingState(!digitalRead(PASSAGGIO_LIVELLO_PIN));
  }

  if (millis() - previousTimeInfo > 1000) {
    previousTimeInfo = millis();
    Serial1.print(previuosLevelCrossingState);
    Serial1.print("|");
    getPlatformInfo("1");
    getPlatformInfo("5");
    getPlatformInfo("7");
    Serial1.println();
  }
}
```
Le funzioni "getSelectedTrain" e "getSelectedPosition" restituiscono rispettivamente il valore del treno selezionato e della posizione selezionata.
Per selezionare il treno occorre tenere premuto il pulsante SWITCH_MODE_PIN precedentemente dichiarato.

```cpp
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
```
La funzione "getTrainID" restituisce sia un array modificato, fornito in input, sia un codice per individuare eventuali errori durante la lettura.
Il compito di questa funzione è di leggere l'ID del treno dalla carta MIFARE, dal blocco specificato nel parametro "block".

```cpp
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
```

Le funzioni "sendData" e "sendLevelCrossingState" hanno lo scopo di effettuare una richiesta di tipo PUT al server, per inviare rispettivamente la posizione del treno sui binari e per iviare lo stato di apertura/chiusura del passaggio a livello.

```cpp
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
  if (!client.connected()) {
    Serial.println();
    Serial.println("disconnecting from server.");
    client.stop();
  }
}

void sendLevelCrossingState(int state) {
  if (previuosLevelCrossingState != state) {
    previuosLevelCrossingState = state;
    if (client.connect(server, 80)) {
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
    if (!client.connected()) {
      Serial.println();
      Serial.println("disconnecting from server.");
      client.stop();
    }
  }
}
```

La funzione "getPlatformInfo" ha il compito di leggere dal server lo stato di occupazione di un binario e di inviare i dati letti ad Arduino UNO tramite la seriale hardware.

```cpp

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

```

**Sketch Arduino UNO rev3**

Le librerie utilizzate per lo sketch di Arduino UNO sono:
LiquidCrystal.h per poter controllare il display LCD.
SoftwareSerial.h per poter utilizzare una seriale di tipo software, utile per poter aggiornare facilmente lo sketch senza rimuovere i dispositivi collegati alla seriale.
Servo.h per poter controllare il servomotore. 


Tra le variabili globali si inizializza la software serial indicando il pin utilizzato per ricevere dati e quello utilizzato per inviarli.
Si inizializza poi il display LCD indicando i pin di reset, enable e i 4 pin per i dati.

regionale1, regionale2, intercity1 e intercity2 sono gli array che contengono i caratteri personalizzati.

```cpp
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

```

Nel setup si avvia la SoftwareSerial con il metodo "begin()".
Poi si inizializza il servomotore indicandone il pin a cui è attaccato.
Infine si inizializza il display LCD indicandone le dimensioni e configurando i caratteri personalizzati.

```cpp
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

```

Nel loop vengono richiamate le funzioni per leggere le informazioni sullo stato dei binari e del passaggio a livello, ricevute entrambe da Arduino Nano.
Le informazioni vengono poi mostrate sul display LCD che ogni due secondi mostra le informazioni per il binario successivo.

```cpp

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

```

La procedura "setServoState" imposta il servomotore in base allo stato aperto/chiuso ricevuto da Arduino Nano.
La procedura "writeOnLCD" stampa il numero del binario, il logo del treno e l'ID del treno presente sul binario indicato dal parametro "platform".

```cpp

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
      passaggioLivello.write(map(30, 0, 1023, 0, 179));
    } else {
      passaggioLivello.write(map(120, 0, 1023, 0, 179));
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

```


## Descrizione del flusso di gestione degli eventi, dalla rilevazione nel campo alla loro propagazione alla simulazione attraverso i microservizi

Gli eventi che possono scatenarsi sono:

- Il rilevamento di un treno
Questo evento è gestito inviando all'API /v1/trains il valore corrispondente all'ID del treno che ne ha causato l'evento e all'ID del sensore che ha fatto scatenare l'evento.

- Passaggio a livello chiuso
La pressione del pulsante del passaggio a livello fa scattare questo evento, che causa la chiamata all'API /v1/level-crossings che aggiorna lo stato del passaggio a livello.

- Stato Binari
La chiamata all'API /v1/platforms consente di ottenere le informazioni riguardanti uno specifico binario, in modo da poter verificare lo stato di occupazione del binario.

# 7. Test e validazione

## TEST CPLE

### TEST CPLE 001

Questo test consiste nell'inserire l'ultima posizione del treno FA8305 (treno che deve fare la rotta Lecce-Bari Centrale e fermarsi al binario 1 TRONCO) al Control Point previsto (CPLE) e inizia a camminare verso la stazione di Bari Centrale. Non appena viene fatta una richiesta PUT al treno al seguente endpoint **/api/v1/trains/FA8305** con il seguente body:
```json
{
    "last_position": "CPLE"
}
```
Il treno verrà inizializzato e inizia a camminare verso la stazione di Bari Centrale.

![Test LE 001](./images/test-le-001.png)
![Test LE 001-2](./images/test-le-001-2.png)


### TEST CPLE 002
Questo test consiste nell'inserire l'ultima posizione del treno FA8305 (treno che deve fare la rotta Lecce-Bari Centrale e fermarsi al binario 1 TRONCO) ad un Control Point non previsto (CPBT). Non appena viene fatta una richiesta PUT al treno al seguente endpoint **/api/v1/trains/FA8305** con il seguente body:
```json
{
    "last_position": "CPBT"
}
```
È stata inserita un ultima posizione non valida, poiché non rientra nel percorso di quel treno; di conseguenza, è stato messo che il treno si trova in ultima posizione nella Stazione di Barletta, ma quest'ultima comunque rimane vuota.

![Test LE 002](./images/test-cple-002.png)

## TEST CPBT

### TEST CPBT 001
Questo test consiste nell'inserire l'ultima posizione del treno REG4431 (treno che deve fare la rotta Barletta-Bari Centrale e fermarsi al binario 4) al Control Point previsto (CPBT) e inizia a camminare verso la stazione di Bari Centrale. Non appena viene fatta una richiesta PUT al treno al seguente endpoint **/api/v1/trains/REG4431** con il seguente body:
```json
{
    "last_position": "CPBT"
}
```
Il treno verrà inizializzato e inizia a camminare verso la stazione di Bari Centrale.

### TEST CPBT 002
Questo test consiste nell'inserire l'ultima posizione del treno REG4431 (treno che deve fare la rotta Barletta-Bari Centrale e fermarsi al binario 4) ad un Control Point non previsto (CPLE). Non appena viene fatta una richiesta PUT al treno al seguente endpoint **/api/v1/trains/REG4431** con il seguente body:
```json
{
    "last_position": "CPLE"
}
```
È stata inserita un ultima posizione non valida, poiché non rientra nel percorso di quel treno; di conseguenza, è stato messo che il treno si trova in ultima posizione nella Stazione di Barletta, ma quest'ultima comunque rimane vuota.

![TEST BT 002](./images/test-cpbt-002.png)

## TEST PL

### TEST PL 001

Questo test consiste nell'inserire l'ultima posizione del treno FA8305 (treno che deve fare la rotta Lecce-Bari Centrale e fermarsi al binario 1 TRONCO) al Control Point previsto (CPLE) e inizia a camminare verso la stazione di Bari Centrale. Non appena viene fatta una richiesta PUT al treno al seguente endpoint **/api/v1/trains/FA8305** con il seguente body:
```json
{
    "last_position": "CPLE"
}
```
Il treno verrà inizializzato e inizia a camminare verso la stazione di Bari Centrale. Dopo che il treno si è fermato sul Control Point precedente (CPLE2).
```json
{
    "last_position": "CPLE2"
}
```

Facciamo un altra richiesta PUT per far camminare il treno prima del passaggio a livello:
```json
{
    "last_position": "CPPL"
}
```
Se il passaggio a livello è chiuso, il treno può continuare a camminare, se invece è aperto il treno si deve fermare. In questo caso non è andato come volevamo.

![Test LE 001](./images/test-le-001.png)
![Test LE 001-2](./images/test-le-001-2.png)
![Test PL 001](./images/test-pl-001.png)

