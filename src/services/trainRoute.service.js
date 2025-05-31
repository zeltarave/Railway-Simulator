const db = require('../config/db.config');
const ApiError = require('../utils/ApiError');
const trainService = require('./train.service');
const stationService = require('./station.service');
const { get } = require('../app');
const platformService = require('./platform.service');

const { UNIQUE_VIOLATION_PSQL_CODE, FOREIGN_KEY_VIOLATION_PSQL_CODE, TRAIN_ROUTE_ALLOWED_SORT_COLUMNS, TRAIN_ROUTE_DEFAULT_SORT_BY, TRAIN_ROUTE_DEFAULT_ORDER } = require('../utils/constants');

/**
 * Aggiunge una nuova fermata al percorso di un treno.
 * @param {number} trainId - L'ID del treno a cui aggiungere la fermata.
 * @param {object} stopData - Dati della fermata.
 * @param {number} stopData.from_station_id - ID della stazione di partenza.
 * @param {number} stopData.to_station_id - ID della stazione di arrivo.
 * @param {number} stopData.sequence_number - Numero progressivo della fermata nel percorso.
 * @param {string} [stopData.platform_id] - ID del binario (opzionale).
 * @param {string} [stopData.scheduled_arrival_time] - Orario di arrivo programmato (ISO 8601). Null per la prima fermata.
 * @param {string} [stopData.scheduled_departure_time] - Orario di partenza programmato (ISO 8601). Null per l'ultima fermata.
 * @param {string} [stopData.status] - Stato iniziale della fermata (default: 'SCHEDULED').
 * @param {string} [stopData.notes] - Note aggiuntive (opzionale).
 * @returns {Promise<object>} La fermata creata.
 * @throws {ApiError} Se il treno o la stazione non esistono, o per violazioni di vincoli o altri errori DB.
 */
const addStopToTrainRoute = async (trainId, stopData) => {
    const {
        from_station_id,
        to_station_id,
        sequence_number,
        platform_id = null,
        scheduled_arrival_time = null,
        scheduled_departure_time = null,
        status = 'SCHEDULED',
        notes = null
    } = stopData;

    await trainService.getTrainById(trainId);

    await stationService.getStationById(from_station_id);
    await stationService.getStationById(to_station_id);

    if (platform_id !== null && platform_id !== undefined) {
        await platformService.getPlatformById(platform_id);
    }

    const query = 'INSERT INTO TrainRoute (train_id, from_station_id, to_station_id, sequence_number, platform_id, scheduled_arrival_time, scheduled_departure_time, status, notes) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *;'
    const values = [
        trainId, from_station_id, to_station_id, sequence_number, platform_id,
        scheduled_arrival_time, scheduled_departure_time, status, notes
    ];

    try {
        const { rows } = await db.query(query, values);
        return rows[0];
    } catch (error) {
        if (error.code === UNIQUE_VIOLATION_PSQL_CODE) {
            if (error.constraint === 'trainroute_train_id_sequence_number_key') {
                throw new ApiError(409, `Train route stop with train ID ${trainId} and sequence number ${sequence_number} already exists.`);
            }
            if (error.constraint === 'trainroute_train_id_station_id_key') {
                 throw new ApiError(409, `Train ${trainId} already has a stop at station ID ${to_station_id}. If multiple stops are needed, sequence numbers must differ.`);
            }
            throw new ApiError(409, `A unique constraint violation occurred: ${error.detail || error.message}`);
        }
        if (error.code === FOREIGN_KEY_VIOLATION_PSQL_CODE) {
             if (error.constraint && error.constraint.includes('platform_id')) {
                throw new ApiError(400, `Invalid platform_id: ${platform_id}. Platform does not exist or is not valid.`);
            }
            throw new ApiError(400, `A foreign key constraint violation occurred: ${error.detail || error.message}`);
        }
        console.error('Error in addStopToTrainRoute service:', error);
        throw new ApiError(500, 'Internal server error adding stop to train route.');
    }
};

/**
 * Recupera tutte le fermate per un dato ID treno, ordinate per numero di sequenza.
 * @param {number} trainId - L'ID del treno.
 * @param {object} options - Opzioni di ordinamento { sortBy, order }
 * @returns {Promise<Array<object>>} Un array di oggetti fermata.
 * @throws {ApiError} Se il treno non esiste (404) o per errori DB (500).
 */
const getTrainRouteByTrainId = async (trainId, { sortBy = TRAIN_ROUTE_DEFAULT_SORT_BY, order = TRAIN_ROUTE_DEFAULT_ORDER } = {}) => {
    await trainService.getTrainById(trainId);

    const sanitizedSortBy = TRAIN_ROUTE_ALLOWED_SORT_COLUMNS.includes(sortBy) ? sortBy : TRAIN_ROUTE_DEFAULT_SORT_BY;
    const upperOrder = typeof order === 'string' ? order.toUpperCase() : '';
    const sanitizedOrder = ['ASC', 'DESC'].includes(upperOrder) ? upperOrder : TRAIN_ROUTE_DEFAULT_ORDER;

    const query = `SELECT * FROM TrainRoute WHERE train_id = $1 ORDER BY ${sanitizedSortBy} ${sanitizedOrder};`
    try {
        const { rows } = await db.query(query, [trainId]);
        return rows;
    } catch (error) {
        console.error('Error in getTrainRouteByTrainId service:', error);
        throw new ApiError(500, 'Internal server error retrieving train route.');
    }
};

/**
 * Recupera una specifica fermata del percorso tramite il suo ID.
 * @param {number} routeStopId - L'ID della fermata del percorso.
 * @returns {Promise<object>} L'oggetto fermata.
 * @throws {ApiError} Se la fermata non viene trovata (404) o per errori DB (500).
 */
const getTrainStopById = async (routeStopId) => {
    const query = 'SELECT * FROM TrainRoute WHERE route_stop_id = $1';
    try {
        const { rows, rowCount } = await db.query(query, [routeStopId]);
        if (rowCount === 0) {
            throw new ApiError(404, `Train route stop with ID ${routeStopId} not found.`);
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) throw error;
        console.error('Error in getTrainStopById service:', error);
        throw new ApiError(500, 'Internal server error retrieving train stop.');
    }
};

/**
 * Aggiorna i dettagli di una specifica fermata del percorso di un treno.
 * @param {number} routeStopId - L'ID della fermata del percorso (route_stop_id).
 * @param {object} updateData - Dati da aggiornare. Campi possibili:
 * platform_id, scheduled_arrival_time, scheduled_departure_time,
 * actual_arrival_time, actual_departure_time, status,
 * delay_arrival_minutes, delay_departure_minutes, notes.
 * @returns {Promise<object>} La fermata aggiornata.
 * @throws {ApiError} Se la fermata non esiste (404) o per altri errori DB (500/400).
 */
const updateTrainStop = async (routeStopId, updateData) => {
    const allowedUpdates = [
        'platform_id', 'scheduled_arrival_time', 'scheduled_departure_time',
        'actual_arrival_time', 'actual_departure_time', 'status',
        'delay_arrival_minutes', 'delay_departure_minutes', 'notes'
    ];

    const updates = {};
    const values = [];
    let valueIndex = 1;

    for (const key of allowedUpdates) {
        if (updateData[key] !== undefined) {
            updates[key] = `$${valueIndex++}`;
            values.push(updateData[key]);
        }
    }

    if (Object.keys(updates).length === 0) {
        throw new ApiError(400, 'No valid fields provided for update.');
    }

    if (updates.platform_id && updateData.platform_id !== null) {
        await platformService.getPlatformById(updateData.platform_id);
    }

    const setClauses = Object.entries(updates)
        .map(([key, placeholder]) => `"${key}" = ${placeholder}`)
        .join(', ');

    const query = `UPDATE TrainRoute SET ${setClauses} WHERE route_stop_id = $${valueIndex} RETURNING *;`
    values.push(routeStopId);

    try {
        const { rows, rowCount } = await db.query(query, values);
        if (rowCount === 0) {
            await getTrainStopById(routeStopId);
            throw new ApiError(404, `Train route stop with ID ${routeStopId} not found.`);
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) throw error;

        if (error.code === FOREIGN_KEY_VIOLATION_PSQL_CODE) {
            if (error.constraint && error.constraint.includes('platform_id')) {
                throw new ApiError(400, `Invalid platform_id: ${updateData.platform_id}. Platform does not exist or is not valid.`);
            }
            throw new ApiError(400, `A foreign key constraint violation occurred: ${error.detail || error.message}`);
        }
         if (error.code === '22P02' && error.message.includes('enum train_route_status')) {
            throw new ApiError(400, `Invalid status value provided. Allowed values are: SCHEDULED, ON_TIME, etc.`);
        }
        console.error('Error in updateTrainStop service:', error);
        throw new ApiError(500, 'Internal server error updating train stop.');
    }
};

/**
 * Rimuove una specifica fermata del percorso di un treno.
 * @param {number} routeStopId - L'ID della fermata del percorso (route_stop_id) da rimuovere.
 * @returns {Promise<boolean>} True se la fermata è stata cancellata, false altrimenti.
 * @throws {ApiError} Se la fermata non viene trovata (404) o per altri errori DB (500).
 */
const removeTrainStop = async (routeStopId) => {
    await getTrainStopById(routeStopId);

    const query = 'DELETE FROM TrainRoute WHERE route_stop_id = $1';
    try {
        const { rowCount } = await db.query(query, [routeStopId]);
        return rowCount > 0;
    } catch (error) {
        console.error('Error in removeTrainStop service:', error);
        throw new ApiError(500, 'Internal server error removing train stop.');
    }
};

/**
 * Assegna il "miglior" binario disponibile a una specifica fermata del percorso di un treno.
 * "Miglior" qui significa il primo binario disponibile trovato.
 * Aggiorna il platform_id nella tabella TrainRoute.
 * @param {number} routeStopId - L'ID della fermata del percorso (route_stop_id).
 * @returns {Promise<object>} La fermata aggiornata con il nuovo platform_id, o la fermata originale se nessun binario è disponibile.
 * @throws {ApiError} Se la fermata non esiste o per altri errori.
 */
const assignBestPlatformToStop = async (routeStopId) => {
    const routeStop = await getTrainStopById(routeStopId);
    const stationIdForStop = routeStop.to_station_id;

    console.log(`DEBUG SERVICE (assignBestPlatformToStop): routeStopId=<span class="math-inline">\{routeStopId\}, stationIdForStop\=</span>{stationIdForStop}`);

    const availablePlatform = await platformService.findAvailablePlatform(stationIdForStop);

    if (!availablePlatform) {
        console.warn(`Nessun binario disponibile trovato per la fermata ${routeStopId} alla stazione ${stationIdForStop}. platform_id non aggiornato.`);
        throw new ApiError(409, `No available platform at station ${stationIdForStop} for route stop ${routeStopId}.`);
        return routeStop;
    }

    const updateData = {
        platform_id: availablePlatform.platform_id
    };

    try {
        const updatedRouteStop = await updateTrainStop(routeStopId, updateData);
        console.log(`Binario ${availablePlatform.platform_number} (ID: ${availablePlatform.platform_id}) assegnato alla fermata ${routeStopId}.`);

        return updatedRouteStop;
    } catch (error) {
        console.error(`Errore durante l'aggiornamento di platform_id per la fermata ${routeStopId}:`, error);
        throw error;
    }
};


module.exports = {
    addStopToTrainRoute,
    getTrainRouteByTrainId,
    getTrainStopById,
    updateTrainStop,
    removeTrainStop,
    assignBestPlatformToStop
};
