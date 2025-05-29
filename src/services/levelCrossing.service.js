const db = require('../config/db.config');
const ApiError = require('../utils/ApiError');

const { LC_ALLOWED_STATUSES, LC_DEFAULT_SORT_BY, LC_DEFAULT_ORDER, LC_ALLOWED_SORT_COLUMNS } = require('../utils/constants');
const { UNIQUE_VIOLATION_PSQL_CODE } = require('../utils/constants');

/**
 * Crea un nuovo passaggio a livello.
 * @param {object} lcData - Dati del passaggio a livello.
 * @param {string} lcData.name - Nome/identificatore univoco.
 * @param {string} [lcData.description] - Descrizione opzionale.
 * @param {string} [lcData.current_status='OPEN'] - Stato iniziale.
 * @returns {Promise<object>} Il passaggio a livello creato.
 */
const createLevelCrossing = async ({ name, description = null, current_status = 'OPEN' }) => {
    if (!name || name.trim() === '') {
        throw new ApiError(400, 'Level crossing name is required.');
    }

    const upperStatus = current_status.toUpperCase();
    if (!LC_ALLOWED_STATUSES.includes(upperStatus)) {
        throw new ApiError(400, `Invalid status: ${current_status}. Allowed statuses are: ${LC_ALLOWED_STATUSES.join(', ')}`);
    }

    const query = `
        INSERT INTO LevelCrossings (name, description, current_status, last_status_change_at)
        VALUES ($1, $2, $3, NOW()) 
        RETURNING *;
    `;
    const values = [name, description, upperStatus];

    try {
        const { rows } = await db.query(query, values);
        return rows[0];
    } catch (error) {
        if (error.code === UNIQUE_VIOLATION_PSQL_CODE) {
            throw new ApiError(409, `Level crossing with name "${name}" already exists.`);
        }
        console.error('Error in createLevelCrossing service:', error);
        throw new ApiError(500, 'Internal server error creating level crossing.');
    }
};

/**
 * Recupera un passaggio a livello specifico tramite il suo ID.
 * @param {number} lcId - L'ID del passaggio a livello.
 * @returns {Promise<object>} L'oggetto passaggio a livello.
 */
const getLevelCrossingById = async (lcId) => {
    const query = 'SELECT * FROM LevelCrossings WHERE level_crossing_id = $1';
    try {
        const { rows, rowCount } = await db.query(query, [lcId]);
        if (rowCount === 0) {
            throw new ApiError(404, `Level crossing with ID ${lcId} not found.`);
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) throw error;
        console.error(`Error in getLevelCrossingById for ID ${lcId}:`, error);
        throw new ApiError(500, `Internal server error retrieving level crossing ${lcId}.`);
    }
};

/**
 * Recupera una lista di tutti i passaggi a livello con filtri, paginazione e ordinamento.
 * @param {object} options - Opzioni di filtro, paginazione e ordinamento.
 * @param {string} [options.status] - Filtra per stato.
 * @returns {Promise<object>} Oggetto contenente { levelCrossings, totalLevelCrossings, limit, offset }.
 */
const getAllLevelCrossings = async (options = {}) => {
    const {
        limit = 10,
        offset = 0,
        sortBy = LC_DEFAULT_SORT_BY,
        order = LC_DEFAULT_ORDER,
        status
    } = options;

    const queryParams = [];
    const whereClauses = [];
    let paramIndex = 1;

    if (status !== undefined) {
        const upperStatus = status.toUpperCase();
        if (LC_ALLOWED_STATUSES.includes(upperStatus)) {
            whereClauses.push(`current_status = $${paramIndex++}`);
            queryParams.push(upperStatus);
        } else {
            console.warn(`Invalid status filter ignored: ${status}`);
        }
    }

    const whereString = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const sanitizedSortBy = LC_ALLOWED_SORT_COLUMNS.includes(sortBy) ? sortBy : LC_DEFAULT_SORT_BY;
    const upperOrder = typeof order === 'string' ? order.toUpperCase() : '';
    const sanitizedOrder = ['ASC', 'DESC'].includes(upperOrder) ? upperOrder : LC_DEFAULT_ORDER;

    const queryText = `
        SELECT level_crossing_id, name, description, current_status, last_status_change_at, created_at, updated_at
        FROM LevelCrossings
        ${whereString}
        ORDER BY "${sanitizedSortBy}" ${sanitizedOrder}
        LIMIT $${paramIndex++} OFFSET $${paramIndex++};
    `;
    const countQueryText = `SELECT COUNT(*) FROM LevelCrossings ${whereString};`;

    const finalQueryParamsList = [...queryParams, limit, offset];
    const finalQueryParamsCount = [...queryParams];

    try {
        const listQueryResult = await db.query(queryText, finalQueryParamsList);
        const levelCrossings = listQueryResult.rows;

        const countQueryResult = await db.query(countQueryText, finalQueryParamsCount);
        let totalLevelCrossings = 0;
        if (countQueryResult.rows && countQueryResult.rows.length > 0 && countQueryResult.rows[0].count !== undefined) {
            totalLevelCrossings = parseInt(countQueryResult.rows[0].count, 10);
        }

        return { levelCrossings, totalLevelCrossings, limit, offset };
    } catch (error) {
        console.error('Error in getAllLevelCrossings service:', error);
        throw new ApiError(500, 'Internal server error retrieving level crossings.');
    }
};

/**
 * Aggiorna lo stato (e potenzialmente altri campi) di un passaggio a livello.
 * @param {number} lcId - L'ID del passaggio a livello.
 * @param {object} updateData - Dati da aggiornare.
 * @param {string} [updateData.current_status] - Il nuovo stato.
 * @param {string} [updateData.name] - Il nuovo nome.
 * @param {string} [updateData.description] - La nuova descrizione.
 * @returns {Promise<object>} Il passaggio a livello aggiornato.
 */
const updateLevelCrossing = async (lcId, updateData) => {
    await getLevelCrossingById(lcId);

    const allowedUpdates = ['name', 'description', 'current_status'];
    const setParts = [];
    const values = [];
    let placeholderIndex = 1;

    for (const key of allowedUpdates) {
        if (updateData[key] !== undefined) {
            let valueToSet = updateData[key];
            if (key === 'current_status') {
                const upperStatus = String(valueToSet).toUpperCase();
                if (!LC_ALLOWED_STATUSES.includes(upperStatus)) {
                    throw new ApiError(400, `Invalid status: ${valueToSet}. Allowed statuses are: ${LC_ALLOWED_STATUSES.join(', ')}`);
                }
                valueToSet = upperStatus;
                setParts.push(`"last_status_change_at" = NOW()`);
            }
            setParts.push(`"${key}" = $${placeholderIndex++}`);
            values.push(valueToSet);
        }
    }

    if (setParts.length === 0) {
        throw new ApiError(400, 'No valid fields provided for update.');
    }

    const setClauseString = setParts.join(', ');
    values.push(lcId);

    const query = `UPDATE LevelCrossings SET ${setClauseString} WHERE level_crossing_id = $${placeholderIndex} RETURNING *;`;

    try {
        const { rows, rowCount } = await db.query(query, values);
        if (rowCount === 0) {
            throw new ApiError(404, `Level crossing with ID ${lcId} not found for update, or no effective changes made.`);
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) throw error;
        if (error.code === UNIQUE_VIOLATION_PSQL_CODE && error.constraint && error.constraint.includes('name')) {
            throw new ApiError(409, `Level crossing name "${updateData.name}" already exists.`);
        }
        console.error(`Error in updateLevelCrossing for ID ${lcId}:`, error);
        throw new ApiError(500, 'Internal server error updating level crossing.');
    }
};


/**
 * Funzione specifica per aggiornare solo lo stato di un passaggio a livello.
 * Questa è la funzione che verrà probabilmente chiamata dagli endpoint admin/simulazione.
 * @param {number} lcId - L'ID del passaggio a livello.
 * @param {string} newStatus - Il nuovo stato.
 * @returns {Promise<object>} Il passaggio a livello aggiornato.
 */
const updateLevelCrossingStatus = async (lcId, newStatus) => {
    const upperNewStatus = newStatus.toUpperCase();
    if (!LC_ALLOWED_STATUSES.includes(upperNewStatus)) {
        throw new ApiError(400, `Invalid new status: ${newStatus}. Allowed statuses are: ${LC_ALLOWED_STATUSES.join(', ')}`);
    }

    try {
        const updatedLc = await updateLevelCrossing(lcId, { current_status: upperNewStatus });
        return updatedLc;
    } catch (error) {
        throw error;
    }
};

/**
 * Cancella un passaggio a livello.
 * @param {number} lcId - L'ID del passaggio a livello da cancellare.
 * @returns {Promise<boolean>} True se il passaggio a livello è stato cancellato.
 * @throws {ApiError} Se il passaggio a livello non viene trovato (404) o per altri errori DB (500).
 */
const deleteLevelCrossing = async (lcId) => {
    await getLevelCrossingById(lcId);

    const query = 'DELETE FROM LevelCrossings WHERE level_crossing_id = $1';
    try {
        const { rowCount } = await db.query(query, [lcId]);
        return rowCount > 0;
    } catch (error) {
        console.error(`Error in deleteLevelCrossing for ID ${lcId}:`, error);
        throw new ApiError(500, 'Internal server error deleting level crossing.');
    }
};


module.exports = {
    createLevelCrossing,
    getLevelCrossingById,
    getAllLevelCrossings,
    updateLevelCrossing, 
    updateLevelCrossingStatus,
    deleteLevelCrossing
};