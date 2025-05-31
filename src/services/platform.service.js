const db = require('../config/db.config');
const ApiError = require('../utils/ApiError');
const stationService = require('./station.service');
const trainService = require('./train.service');

const { UNIQUE_VIOLATION_PSQL_CODE, FOREIGN_KEY_VIOLATION_PSQL_CODE, PLATFORM_ALLOWED_SORT_COLUMNS, PLATFORM_DEFAULT_SORT_BY, PLATFORM_DEFAULT_ORDER, PLATFORM_ALLOWED_STATUSES } = require('../utils/constants');


/**
 * Crea un nuovo binario per una stazione.
 * @param {object} platformData - Dati del binario.
 * @param {number} platformData.station_id - ID della stazione a cui appartiene il binario.
 * @param {string} platformData.platform_number - Numero/nome del binario (es. "1", "2A").
 * @param {string} [platformData.status='AVAILABLE'] - Stato iniziale del binario.
 * @returns {Promise<object>} Il binario creato.
 * @throws {ApiError} Se la stazione non esiste, per violazioni di vincoli (es. station_id + platform_number duplicati) o altri errori DB.
 */
const createPlatform = async ({ station_id, platform_number, status = 'AVAILABLE' }) => {
    await stationService.getStationById(station_id);

    if (!PLATFORM_ALLOWED_STATUSES.includes(status.toUpperCase())) {
        throw new ApiError(400, `Invalid platform status: ${status}. Allowed statuses are: ${PLATFORM_ALLOWED_STATUSES.join(', ')}`);
    }

    const query = `
        INSERT INTO Platform (station_id, platform_number, status)
        VALUES ($1, $2, $3)
        RETURNING *;
    `;
    const values = [station_id, platform_number, status.toUpperCase()];

    try {
        const { rows } = await db.query(query, values);
        return rows[0];
    } catch (error) {
        if (error.code === UNIQUE_VIOLATION_PSQL_CODE) {
            if (error.constraint === 'platform_station_id_platform_number_key') {
                throw new ApiError(409, `Platform number "${platform_number}" already exists for station ID ${station_id}.`);
            }
            throw new ApiError(409, `A unique constraint violation occurred: ${error.detail || error.message}`);
        }
        console.error('Error in createPlatform service:', error);
        throw new ApiError(500, 'Internal server error creating platform.');
    }
};

/**
 * Recupera un binario specifico tramite il suo ID.
 * @param {number} platformId - L'ID del binario.
 * @returns {Promise<object>} L'oggetto binario.
 * @throws {ApiError} Se il binario non viene trovato (404) o per errori DB (500).
 */
const getPlatformById = async (platformId) => {
    const query = 'SELECT * FROM Platform WHERE platform_id = $1';
    try {
        const { rows, rowCount } = await db.query(query, [platformId]);
        if (rowCount === 0) {
            throw new ApiError(404, `Platform with ID ${platformId} not found.`);
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) throw error;
        console.error(`Error in getPlatformById for platformId ${platformId}:`, error);
        throw new ApiError(500, `Internal server error retrieving platform ${platformId}.`);
    }
};

/**
 * Recupera tutti i binari per una specifica stazione.
 * @param {number} stationId - L'ID della stazione.
 * @param {object} options - Opzioni per paginazione e ordinamento { limit, offset, sortBy, order }.
 * @returns {Promise<object>} Oggetto contenente { platforms, totalPlatforms, limit, offset }.
 * @throws {ApiError} Se la stazione non esiste (404) o per errori DB (500).
 */
const getPlatformsByStationId = async (stationId, { limit = 10, offset = 0, sortBy = PLATFORM_DEFAULT_SORT_BY, order = PLATFORM_DEFAULT_ORDER } = {}) => {
    await stationService.getStationById(stationId);

    try {
        const sanitizedSortBy = PLATFORM_ALLOWED_SORT_COLUMNS.includes(sortBy) ? sortBy : PLATFORM_DEFAULT_SORT_BY;
        const upperOrder = typeof order === 'string' ? order.toUpperCase() : '';
        const sanitizedOrder = ['ASC', 'DESC'].includes(upperOrder) ? upperOrder : PLATFORM_DEFAULT_ORDER;

        const queryText = `SELECT platform_id, station_id, platform_number, status, current_train_id, created_at, updated_at FROM Platform WHERE station_id = $1 ORDER BY ${sanitizedSortBy} ${sanitizedOrder} LIMIT $2 OFFSET $3;`;
        const countQuery = 'SELECT COUNT(*) FROM Platform WHERE station_id = $1';

        const listQueryResult = await db.query(queryText, [stationId, limit, offset]);
        const platforms = listQueryResult.rows;

        const countQueryResult = await db.query(countQuery, [stationId]);
        let totalPlatforms = 0;
        if (countQueryResult.rows && countQueryResult.rows.length > 0 && countQueryResult.rows[0].count !== undefined) {
            totalPlatforms = parseInt(countQueryResult.rows[0].count, 10);
        }

        return { platforms, totalPlatforms, limit, offset };
    } catch (error) {
        console.error(`Error in getPlatformsByStationId for stationId ${stationId}:`, error);
        throw new ApiError(500, `Internal server error retrieving platforms for station ${stationId}.`);
    }
};

/**
 * Aggiorna i dettagli di un binario esistente.
 * @param {number} platformId - L'ID del binario da aggiornare.
 * @param {object} updateData - Dati da aggiornare. Campi possibili: platform_number, status, current_train_id.
 * @returns {Promise<object>} Il binario aggiornato.
 * @throws {ApiError} Se il binario non viene trovato (404), per violazioni di vincoli o altri errori DB.
 */
const updatePlatform = async (platformId, updateData) => {
    const existingPlatform = await getPlatformById(platformId);

    const allowedUpdates = ['platform_number', 'status', 'current_train_id'];
    const updates = {};
    const values = [];
    let valueIndex = 1;

    for (const key of allowedUpdates) {
        if (updateData[key] !== undefined) {
            if (key === 'current_train_id' && updateData[key] === null) {
                updates[key] = `$${valueIndex++}`;
                values.push(null);
            } else if (key === 'status' && updateData[key] !== undefined) {
                const newStatus = String(updateData[key]).toUpperCase();
                if (!PLATFORM_ALLOWED_STATUSES.includes(newStatus)) {
                    throw new ApiError(400, `Invalid platform status: ${updateData[key]}. Allowed statuses are: ${PLATFORM_ALLOWED_STATUSES.join(', ')}`);
                }
                updates[key] = `$${valueIndex++}`;
                values.push(newStatus);
            }
            else {
                updates[key] = `$${valueIndex++}`;
                values.push(updateData[key]);
            }
        }
    }

    if (Object.keys(updates).length === 0) {
        throw new ApiError(400, 'No valid fields provided for update.');
    }

    if (updates.current_train_id && updateData.current_train_id !== null) {
        await trainService.getTrainById(updateData.current_train_id);
    }

    const setClauses = Object.entries(updates)
        .map(([key, placeholder]) => `"${key}" = ${placeholder}`)
        .join(', ');

    const query = `UPDATE Platform SET ${setClauses} WHERE platform_id = $${valueIndex} RETURNING *;`;
    values.push(platformId);

    try {
        const { rows, rowCount } = await db.query(query, values);
        if (rowCount === 0) {
            throw new ApiError(404, `Platform with ID ${platformId} not found for update, or no effective changes made.`);
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) throw error;

        if (error.code === UNIQUE_VIOLATION_PSQL_CODE) {
            if (error.constraint === 'platform_station_id_platform_number_key' && updates.platform_number) {
                 throw new ApiError(409, `Platform number "${updateData.platform_number}" already exists for station ID ${existingPlatform.station_id}.`);
            }
            throw new ApiError(409, `A unique constraint violation occurred: ${error.detail || error.message}`);
        }
        if (error.code === FOREIGN_KEY_VIOLATION_PSQL_CODE) {
            if (error.constraint && error.constraint.includes('current_train_id')) {
                throw new ApiError(400, `Invalid current_train_id: ${updateData.current_train_id}. Train does not exist.`);
            }
            throw new ApiError(400, `A foreign key constraint violation occurred: ${error.detail || error.message}`);
        }
        console.error(`Error in updatePlatform for platformId ${platformId}:`, error);
        throw new ApiError(500, 'Internal server error updating platform.');
    }
};

/**
 * Cancella un binario.
 * @param {number} platformId - L'ID del binario da cancellare.
 * @returns {Promise<boolean>} True se il binario è stato cancellato.
 * @throws {ApiError} Se il binario non viene trovato (404) o per altri errori DB (500).
 */
const deletePlatform = async (platformId) => {
    await getPlatformById(platformId);

    const query = 'DELETE FROM Platform WHERE platform_id = $1';
    try {
        const { rowCount } = await db.query(query, [platformId]);
        return rowCount > 0;
    } catch (error) {
        console.error(`Error in deletePlatform for platformId ${platformId}:`, error);
        throw new ApiError(500, 'Internal server error deleting platform.');
    }
};

/**
 * Assegna un treno a un binario.
 * @param {number} platformId - L'ID del binario.
 * @param {number} trainId - L'ID del treno da assegnare.
 * @returns {Promise<object>} Il binario aggiornato.
 * @throws {ApiError} Se il binario o il treno non esistono, se il binario non è disponibile, o per altri errori.
 */
const assignTrainToPlatform = async (platformId, trainId) => {
    const platform = await getPlatformById(platformId);

    await trainService.getTrainById(trainId);

    if (platform.current_train_id !== null) {
        throw new ApiError(409, `Platform ${platform.platform_number} (ID: ${platformId}) is already occupied by train ID ${platform.current_train_id}.`);
    }
    
    if (platform.status !== 'AVAILABLE') {
        throw new ApiError(409, `Platform ${platform.platform_number} (ID: ${platformId}) is not available. Current status: ${platform.status}.`);
    }

    const updateData = {
        current_train_id: trainId,
        status: 'OCCUPIED'
    };

    try {
        return await updatePlatform(platformId, updateData);
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }
        console.error(`Error assigning train ${trainId} to platform ${platformId}:`, error);
        throw new ApiError(500, `Internal server error assigning train to platform.`);
    }
};

/**
 * Libera un binario (rimuove il treno e imposta lo stato ad AVAILABLE).
 * @param {number} platformId - L'ID del binario da liberare.
 * @returns {Promise<object>} Il binario aggiornato.
 * @throws {ApiError} Se il binario non esiste o per altri errori.
 */
const releasePlatform = async (platformId) => {
    await getPlatformById(platformId);

    const updateData = {
        current_train_id: null,
        status: 'AVAILABLE'
    };
    try {
        return await updatePlatform(platformId, updateData);
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }
        console.error(`Error releasing platform ${platformId}:`, error);
        throw new ApiError(500, `Internal server error releasing platform.`);
    }
};

/**
 * Trova un binario disponibile in una data stazione.
 * Per "disponibile" si intende status = 'AVAILABLE' e current_train_id IS NULL.
 * @param {number} stationId - L'ID della stazione.
 * @param {string} [preferredOrder='ASC'] - Ordine per platform_number ('ASC' o 'DESC') per selezionare il primo disponibile.
 * @returns {Promise<object|null>} L'oggetto binario disponibile, o null se nessuno viene trovato.
 */
const findAvailablePlatform = async (stationId, preferredOrder = 'ASC') => {
    console.log(`DEBUG SERVICE (findAvailablePlatform): Cercando binari per stationId=<span class="math-inline">\{stationId\}, type\=</span>{typeof stationId}`);
    try {
        await stationService.getStationById(stationId);
    } catch (error) {
        console.error(`DEBUG SERVICE (findAvailablePlatform): Errore da stationService.getStationById per stationId ${stationId}:`, error.message);
        throw error;
    }
    const orderDirection = ['ASC', 'DESC'].includes(preferredOrder.toUpperCase()) ? preferredOrder.toUpperCase() : 'ASC';

    const query = `SELECT * FROM Platform WHERE station_id = $1 AND status = 'AVAILABLE' AND current_train_id IS NULL ORDER BY platform_number ${orderDirection} LIMIT 1; `;

    console.log(`DEBUG SERVICE (findAvailablePlatform): Eseguendo query: <span class="math-inline">\{query\} con params\: \[</span>{stationId}]`); // LOG C
    try {
        const { rows, rowCount } = await db.query(query, [stationId]);
        console.log(`DEBUG SERVICE (findAvailablePlatform): Query result - rowCount=<span class="math-inline">\{rowCount\}, rows\=</span>{JSON.stringify(rows)}`); // LOG E
        return rowCount > 0 ? rows[0] : null;
    } catch (error) {
        console.error(`Error in findAvailablePlatform for stationId ${stationId}:`, error);
        throw new ApiError(500, `Internal server error finding available platform for station ${stationId}.`);
    }
};


module.exports = {
    createPlatform,
    getPlatformById,
    getPlatformsByStationId,
    updatePlatform,
    deletePlatform,
    assignTrainToPlatform,
    releasePlatform,
    findAvailablePlatform
};
