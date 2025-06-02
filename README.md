# Why Push/Pull Architecture?

# Endpoint API

Ogni Endpoint API inizia con **/api/v1/**
## 1. Stazioni (`/stations`)

Endpoint per la gestione delle stazioni ferroviarie.

---

### 1.1 Recupera Lista Stazioni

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

### 1.2 Crea Nuova Stazione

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

### 1.3 Recupera Dettagli Stazione Specifica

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

### 1.4 Aggiorna Stazione Esistente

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

### 1.5 Cancella Stazione Esistente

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

## 2. Treni (`/trains`)

Endpoint per la gestione delle informazioni generali dei treni.

### 2.1 Recupera Lista Treni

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

### 2.2 Crea Nuovo Treno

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

### 2.3 Recupera Dettagli Treno Specifico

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

### 2.4 Aggiorna Treno Esistente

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

### 2.5 Cancella Treno Esistente

* **Endpoint:** `DELETE /api/v1/trains/:trainId`
* **Descrizione:** Cancella un treno esistente. Le fermate associate in `TrainRoute` verranno cancellate a cascata.
* **Parametri Path:** `trainId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

## 3. Percorsi/Fermate dei Treni (`TrainRoute`)

Endpoint per gestire le singole fermate (tratte) dei percorsi dei treni.

### 3.1 Aggiungi Fermata a un Treno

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

### 3.2 Recupera Fermate di un Treno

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

### 3.3 Aggiorna Dettagli Fermata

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

### 3.4 Cancella Fermata

* **Endpoint:** `DELETE /api/v1/route-stops/:routeStopId`
* **Descrizione:** Cancella una specifica fermata del percorso.
* **Parametri Path:** `routeStopId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

### 3.5 Assegna Miglior Binario a una Fermata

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

## 4. Binari (`Platform`)

Endpoint per la gestione dei binari all'interno delle stazioni e per operazioni dirette sui binari.

### 4.1 Crea Nuovo Binario per una Stazione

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

### 4.2 Recupera Binari di una Stazione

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

### 4.3 Recupera Dettagli Binario Specifico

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

### 4.4 Aggiorna Binario Esistente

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

### 4.5 Cancella Binario Esistente

* **Endpoint:** `DELETE /api/v1/platforms/:platformId`
* **Descrizione:** Cancella un binario esistente. Le `TrainRoute` che referenziano questo binario avranno il loro `platform_id` impostato a `NULL` (a causa di `ON DELETE SET NULL`).
* **Parametri Path:** `platformId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

### 4.6 Assegna Treno a un Binario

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

### 4.7 Libera un Binario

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

## 5. Annunci (`/announcements`)

Endpoint per la gestione degli annunci della stazione.

### 5.1 Recupera Lista Annunci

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

### 5.2 Crea Nuovo Annuncio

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

### 5.3 Recupera Dettagli Annuncio Specifico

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

### 5.4 Aggiorna Annuncio Esistente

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

### 5.5 Cancella Annuncio Esistente

* **Endpoint:** `DELETE /api/v1/announcements/:announcementId`
* **Descrizione:** Cancella un annuncio esistente.
* **Parametri Path:** `announcementId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---
## 6. Passaggi a Livello (`/level-crossings`)

Endpoint per la gestione dei passaggi a livello.

### 6.1 Recupera Lista Passaggi a Livello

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

### 6.2 Crea Nuovo Passaggio a Livello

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

### 6.3 Recupera Dettagli Passaggio a Livello Specifico

* **Endpoint:** `GET /api/v1/level-crossings/:lcId`
* **Descrizione:** Recupera i dettagli di un passaggio a livello specifico.
* **Parametri Path:** `lcId` (Integer, obbligatorio).
* **Risposta di Successo (200 OK):** (Oggetto passaggio a livello)
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

### 6.4 Aggiorna Passaggio a Livello Esistente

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

### 6.5 Cancella Passaggio a Livello Esistente

* **Endpoint:** `DELETE /api/v1/level-crossings/:lcId`
* **Descrizione:** Cancella un passaggio a livello.
* **Parametri Path:** `lcId` (Integer, obbligatorio).
* **Risposta di Successo (204 No Content):** Nessun corpo.
* **Risposte di Errore:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.


---

# EER Model

![EER Model](./images/eer_model.png)