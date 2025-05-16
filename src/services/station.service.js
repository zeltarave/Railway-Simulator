const db = require('../config/db.config');
const ApiError = require('../utils/ApiError');

const ALLOWED_SORT_COLUMNS = ['station_id', 'name', 'city', 'country_code', 'created_at', 'updated_at'];
const DEFAULT_SORT_BY = 'name';
const DEFAULT_ORDER = 'ASC';

/**
 * Recupera una lista di tutte le stazioni con paginazione e ordinamento.
 * @param {object} options - Opzioni per paginazione e ordinamento { limit, offset, sortBy, order }
 * @returns {Promise<object>} Oggetto contenente { stations, totalStations, limit, offset }.
 */
const getAllStations = async ({ limit = 10, offset = 0, sortBy = DEFAULT_SORT_BY, order = DEFAULT_ORDER } = {}) => {
    try {
        const sanitizedSortBy = ALLOWED_SORT_COLUMNS.includes(sortBy) ? sortBy : DEFAULT_SORT_BY;

        const upperOrder = typeof order === 'string' ? order.toUpperCase() : '';
        const sanitizedOrder = ['ASC', 'DESC'].includes(upperOrder) ? upperOrder : DEFAULT_ORDER;

        const query = `SELECT station_id, name, city, country_code, created_at, updated_at FROM Station ORDER BY ${sanitizedSortBy} ${sanitizedOrder} LIMIT $1 OFFSET $2`;
        const countQuery = 'SELECT COUNT(*) FROM Station';

        const listQueryResult = await db.query(query, [limit, offset]);
        const { rows } = listQueryResult;
        const countQueryResult = await db.query(countQuery);
        const { rows: countRows } = countQueryResult;

        let parsedCount;
        if (countRows && countRows.length > 0 && countRows[0] && countRows[0].count !== undefined) {
            parsedCount = parseInt(countRows[0].count, 10);
        } else {
            parsedCount = NaN;
        }

        const totalStations = parsedCount;
        const resultObject = { stations: rows, totalStations, limit, offset };
        return resultObject;

    } catch (error) {
        console.error('Error in getAllStations service:', error);
        throw error;
    }
};

/**
 * Crea una nuova stazione.
 * @param {object} trainData - Dati della stazione { name, city, country_code }
 * @returns {Promise<object>} La stazione creata.
 * @throws {ApiError} Se la stazione esiste già (409) o per altri errori DB (500).
 */
const createStation = async ({ name, city, country_code }) => {
        const query = 'INSERT INTO Station (name, city, country_code) VALUES ($1, $2, $3) RETURNING *';
        const values = [name, city, country_code];
        try {
            const { rows } = await db.query(query, values);
            return rows[0];
        } catch (error) {
            if (error.code === '23505') {
                throw new ApiError(409, `Station with name "${name}" already exists.`);
            }
            console.error('Error in createStation service:', error);
            throw new ApiError(500, 'Internal server error');
        }
};

/**
 * Recupera una stazione per ID.
 * @param {number} stationId - L'ID della stazione.
 * @returns {Promise<object>} L'oggetto stazione.
 * @throws {ApiError} Se la stazione non viene trovata (404).
 */
const getStationById = async (stationId) => {
    const { rows } = await db.query(
        'SELECT * FROM Station WHERE station_id = $1',
        [stationId]
    );
    if (rows.length === 0) {
        throw new ApiError(404, 'Station not found.');
    }
    return rows[0];
};

/**
 * Aggiorna i dettagli di una stazione esistente.
 * @param {number} stationId - L'ID della stazione da aggiornare.
 * @param {object} updateData - Dati da aggiornare { name, city, country_code }
 * @returns {Promise<object>} La stazione aggiornata.
 * @throws {ApiError} Se la stazione non viene trovata (404), se il nome esiste già (409) o per altri errori DB (500).
 */
const updateStation = async (stationId, { name, city, country_code }) => {
    const existingStation = await getStationById(stationId);
    if (!existingStation) {
        throw new ApiError(404, 'Station not found for update.');
    }

    const newName = name !== undefined ? name : existingStation.name;
    const newCity = city !== undefined ? city : existingStation.city;
    const newCountryCode = country_code !== undefined ? country_code : existingStation.country_code;
    const query = 'UPDATE Station SET name = $1, city = $2, country_code = $3 WHERE station_id = $4 RETURNING *';
    const values = [newName, newCity, newCountryCode, stationId];
    try {
        const { rows } = await db.query(query, values);
        if (rows.length === 0) {
            throw new ApiError(404, 'Station not found for update, or no changes made that would return rows.');
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        if (error.code === '23505') {
            throw new ApiError(409, `Station with name "${newName}" already exists.`);
        }

        console.error('Error in updateStation service:', error);
        throw new ApiError(500, 'Internal server error during station update.');
    }
};

/**
 * Cancella una stazione.
 * @param {number} stationId - L'ID della stazione da cancellare.
 * @returns {Promise<boolean>} true se la stazione è stata cancellata, false altrimenti.
 * @throws {ApiError} Se la stazione non viene trovata (404) o per altri errori DB (500).
 */
const deleteStation = async (stationId) => {
    const existingStation = await getStationById(stationId);
    if (!existingStation) {
        throw new ApiError(404, 'Station not found for deletion.');
    }
    const query = 'DELETE FROM Station WHERE station_id = $1 RETURNING *';
    try {
        const { rowCount } = await db.query(query, [stationId]);
        return rowCount > 0;
    } catch (error) {
        console.error('Error in deleteStation service:', error);
        throw new ApiError(500, 'Internal server error during station deletion.');
    }
};

module.exports = {
    getAllStations,
    getStationById,
    createStation,
    updateStation,
    deleteStation
};