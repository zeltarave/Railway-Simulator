const db = require('../config/db.config');
const ApiError = require('../utils/ApiError');
const stationService = require('./station.service');

const ANNOUNCEMENT_ALLOWED_SORT_COLUMNS = ['announcement_id', 'message_type', 'is_active', 'valid_from', 'valid_until', 'created_at', 'updated_at', 'station_id'];
const ANNOUNCEMENT_DEFAULT_SORT_BY = 'created_at';
const ANNOUNCEMENT_DEFAULT_ORDER = 'DESC';

const ALLOWED_ANNOUNCEMENT_TYPES = ['INFO', 'WARNING', 'ALERT', 'UPDATE', 'CANCELLATION', 'SERVICE'];

/**
 * Crea un nuovo annuncio.
 * @param {object} announcementData - Dati dell'annuncio.
 * @param {number} [announcementData.station_id] - ID della stazione (opzionale, per annunci specifici di una stazione).
 * @param {string} announcementData.message_content_it - Contenuto del messaggio in italiano (obbligatorio).
 * @param {string} [announcementData.message_type='INFO'] - Tipo di messaggio.
 * @param {boolean} [announcementData.is_active=true] - Se l'annuncio è attivo.
 * @param {string} [announcementData.valid_from] - Data/ora inizio validità (ISO 8601).
 * @param {string} [announcementData.valid_until] - Data/ora fine validità (ISO 8601).
 * @returns {Promise<object>} L'annuncio creato.
 * @throws {ApiError} Se station_id fornito non esiste, per tipo di messaggio non valido, o altri errori DB.
 */
const createAnnouncement = async (announcementData) => {
    const {
        station_id = null,
        message_content_it,
        message_type = 'INFO',
        is_active = true,
        valid_from = null,
        valid_until = null
    } = announcementData;

    if (!message_content_it || message_content_it.trim() === '') {
        throw new ApiError(400, 'message_content_it is required.');
    }

    const upperMessageType = message_type.toUpperCase();
    if (!ALLOWED_ANNOUNCEMENT_TYPES.includes(upperMessageType)) {
        throw new ApiError(400, `Invalid message_type: ${message_type}. Allowed types are: ${ALLOWED_ANNOUNCEMENT_TYPES.join(', ')}`);
    }

    if (station_id !== null && station_id !== undefined) {
        await stationService.getStationById(station_id);
    }

    const query = `
        INSERT INTO Announcement (
            station_id, message_content_it, message_type, 
            is_active, valid_from, valid_until
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *;
    `;
    const values = [
        station_id, message_content_it, upperMessageType,
        is_active, valid_from, valid_until
    ];

    try {
        const { rows } = await db.query(query, values);
        return rows[0];
    } catch (error) {
        console.error('Error in createAnnouncement service:', error);
        throw new ApiError(500, 'Internal server error creating announcement.');
    }
};

/**
 * Recupera un annuncio specifico tramite il suo ID.
 * @param {number} announcementId - L'ID dell'annuncio.
 * @returns {Promise<object>} L'oggetto annuncio.
 * @throws {ApiError} Se l'annuncio non viene trovato (404) o per errori DB (500).
 */
const getAnnouncementById = async (announcementId) => {
    const query = 'SELECT * FROM Announcement WHERE announcement_id = $1';
    try {
        const { rows, rowCount } = await db.query(query, [announcementId]);
        if (rowCount === 0) {
            throw new ApiError(404, `Announcement with ID ${announcementId} not found.`);
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) throw error;
        console.error(`Error in getAnnouncementById for ID ${announcementId}:`, error);
        throw new ApiError(500, `Internal server error retrieving announcement ${announcementId}.`);
    }
};

/**
 * Recupera una lista di annunci con filtri, paginazione e ordinamento.
 * @param {object} options - Opzioni di filtro, paginazione e ordinamento.
 * @param {number} [options.station_id] - Filtra per ID stazione.
 * @param {boolean} [options.is_active] - Filtra per stato attivo/inattivo.
 * @param {string} [options.message_type] - Filtra per tipo di messaggio.
 * @param {string} [options.active_now] - Se 'true', restituisce annunci validi ora (valid_from <= NOW() AND (valid_until >= NOW() OR valid_until IS NULL)).
 * @returns {Promise<object>} Oggetto contenente { announcements, totalAnnouncements, limit, offset }.
 */
const getAllAnnouncements = async (options = {}) => {
    const {
        limit = 10,
        offset = 0,
        sortBy = ANNOUNCEMENT_DEFAULT_SORT_BY,
        order = ANNOUNCEMENT_DEFAULT_ORDER,
        station_id,
        is_active,
        message_type,
        active_now
    } = options;

    const queryParams = [];
    const whereClauses = [];
    let paramIndex = 1;

    if (station_id !== undefined) {
        whereClauses.push(`station_id = $${paramIndex++}`);
        queryParams.push(station_id);
    }
    if (is_active !== undefined) {
        whereClauses.push(`is_active = $${paramIndex++}`);
        queryParams.push(is_active === 'true' || is_active === true);
    }
    if (message_type !== undefined) {
        const upperMsgType = message_type.toUpperCase();
        if (ALLOWED_ANNOUNCEMENT_TYPES.includes(upperMsgType)) {
            whereClauses.push(`message_type = $${paramIndex++}`);
            queryParams.push(upperMsgType);
        } else {
            console.warn(`Invalid message_type filter ignored: ${message_type}`);
        }
    }
    if (active_now === 'true' || active_now === true) {
        whereClauses.push(`(valid_from IS NULL OR valid_from <= NOW())`);
        whereClauses.push(`(valid_until IS NULL OR valid_until >= NOW())`);
        if (is_active === undefined) {
            whereClauses.push(`is_active = true`);
        }
    }


    const whereString = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const sanitizedSortBy = ANNOUNCEMENT_ALLOWED_SORT_COLUMNS.includes(sortBy) ? sortBy : ANNOUNCEMENT_DEFAULT_SORT_BY;
    const upperOrder = typeof order === 'string' ? order.toUpperCase() : '';
    const sanitizedOrder = ['ASC', 'DESC'].includes(upperOrder) ? upperOrder : ANNOUNCEMENT_DEFAULT_ORDER;

    const queryText = `SELECT announcement_id, station_id, message_type, message_content_it, is_active, valid_from, valid_until, created_at, updated_at FROM Announcement ${whereString} ORDER BY "${sanitizedSortBy}" ${sanitizedOrder} LIMIT $${paramIndex++} OFFSET $${paramIndex++};`;
    const countQueryText = `SELECT COUNT(*) FROM Announcement ${whereString};`;
    const finalQueryParamsList = [...queryParams, limit, offset];
    const finalQueryParamsCount = [...queryParams];


    try {
        const listQueryResult = await db.query(queryText, finalQueryParamsList);
        const announcements = listQueryResult.rows;

        const countQueryResult = await db.query(countQueryText, finalQueryParamsCount);
        let totalAnnouncements = 0;
        if (countQueryResult.rows && countQueryResult.rows.length > 0 && countQueryResult.rows[0].count !== undefined) {
            totalAnnouncements = parseInt(countQueryResult.rows[0].count, 10);
        }

        return { announcements, totalAnnouncements, limit, offset };
    } catch (error) {
        console.error('Error in getAllAnnouncements service:', error);
        throw new ApiError(500, 'Internal server error retrieving announcements.');
    }
};

/**
 * Aggiorna un annuncio esistente.
 * @param {number} announcementId - L'ID dell'annuncio da aggiornare.
 * @param {object} updateData - Dati da aggiornare.
 * @returns {Promise<object>} L'annuncio aggiornato.
 * @throws {ApiError} Se l'annuncio non viene trovato, per dati non validi o altri errori DB.
 */
const updateAnnouncement = async (announcementId, updateData) => {
    await getAnnouncementById(announcementId);

    const allowedUpdates = [
        'station_id', 'message_content_it', 'message_type',
        'is_active', 'valid_from', 'valid_until'
    ];
    const updates = {};
    const values = [];
    let valueIndex = 1;

    for (const key of allowedUpdates) {
        if (updateData[key] !== undefined) {
            if (key === 'message_type') {
                const upperMsgType = String(updateData[key]).toUpperCase();
                if (!ALLOWED_ANNOUNCEMENT_TYPES.includes(upperMsgType)) {
                    throw new ApiError(400, `Invalid message_type: ${updateData[key]}. Allowed types are: ${ALLOWED_ANNOUNCEMENT_TYPES.join(', ')}`);
                }
                updates[key] = `$${valueIndex++}`;
                values.push(upperMsgType);
            } else if (key === 'station_id' && updateData[key] !== null) {
                await stationService.getStationById(updateData[key]);
                updates[key] = `$${valueIndex++}`;
                values.push(updateData[key]);
            }
             else if (key === 'station_id' && updateData[key] === null) {
                updates[key] = `$${valueIndex++}`;
                values.push(null);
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

    const setClauses = Object.entries(updates)
        .map(([key, placeholder]) => `"${key}" = ${placeholder}`)
        .join(', ');

    const query = `UPDATE Announcement SET ${setClauses} WHERE announcement_id = ${valueIndex} RETURNING *;`;
    values.push(announcementId);
    console.log(values);
    console.log(query);

    try {
        const { rows, rowCount } = await db.query(query, values);
        if (rowCount === 0) {
            throw new ApiError(404, `Announcement with ID ${announcementId} not found for update, or no effective changes made.`);
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) throw error;
        console.error(`Error in updateAnnouncement for ID ${announcementId}:`, error);
        throw new ApiError(500, 'Internal server error updating announcement.');
    }
};

/**
 * Cancella un annuncio.
 * @param {number} announcementId - L'ID dell'annuncio da cancellare.
 * @returns {Promise<boolean>} True se l'annuncio è stato cancellato.
 * @throws {ApiError} Se l'annuncio non viene trovato (404) o per altri errori DB (500).
 */
const deleteAnnouncement = async (announcementId) => {
    await getAnnouncementById(announcementId);

    const query = 'DELETE FROM Announcement WHERE announcement_id = $1';
    try {
        const { rowCount } = await db.query(query, [announcementId]);
        return rowCount > 0;
    } catch (error) {
        console.error(`Error in deleteAnnouncement for ID ${announcementId}:`, error);
        throw new ApiError(500, 'Internal server error deleting announcement.');
    }
};

module.exports = {
    createAnnouncement,
    getAnnouncementById,
    getAllAnnouncements,
    updateAnnouncement,
    deleteAnnouncement,
};
