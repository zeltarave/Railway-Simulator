const db = require('../config/db.config');
const ApiError = require('../utils/ApiError');

const { TRAIN_ALLOWED_SORT_COLUMNS, TRAIN_DEFAULT_SORT_BY, TRAIN_DEFAULT_ORDER } = require('../utils/constants');

/**
 * Recupera una lista di tutti i treni con paginazione e ordinamento.
 * @param {object} options - Opzioni per paginazione e ordinamento { limit, offset, sortBy, order }
 * @returns {Promise<object>} Oggetto contenente { trains, totalTrains, limit, offset }.
 */
const getAllTrains = async ({ limit = 10, offset = 0, sortBy = TRAIN_DEFAULT_SORT_BY, order = TRAIN_DEFAULT_ORDER } = {}) => {
    try {
        const sanitizedSortBy = TRAIN_ALLOWED_SORT_COLUMNS.includes(sortBy) ? sortBy : TRAIN_DEFAULT_SORT_BY;
        const upperOrder = typeof order === 'string' ? order.toUpperCase() : '';
        const sanitizedOrder = ['ASC', 'DESC'].includes(upperOrder) ? upperOrder : TRAIN_DEFAULT_ORDER;

        const query = `SELECT train_id, train_number, type, operator, last_position, created_at, updated_at 
                           FROM Train 
                           ORDER BY ${sanitizedSortBy} ${sanitizedOrder} 
                           LIMIT $1 OFFSET $2`;
        const countQuery = 'SELECT COUNT(*) FROM Train';

        const listQueryResult = await db.query(query, [limit, offset]);
        const trains = listQueryResult.rows;

        const countQueryResult = await db.query(countQuery);
        let totalTrains ;
        if (countQueryResult.rows && countQueryResult.rows.length > 0 && countQueryResult.rows[0] && countQueryResult.rows[0].count !== undefined) {
            totalTrains = parseInt(countQueryResult.rows[0].count, 10);
        } else {
            totalTrains = NaN;
        }

        return { trains, totalTrains, limit, offset };
    } catch (error) {
        console.error('Error in getAllTrains service:', error);
        throw new ApiError(500, 'Internal server error retrieving trains.');
    }
};

/**
 * Crea un nuovo treno.
 * @param {object} trainData - Dati del treno { train_number, type, operator }
 * @returns {Promise<object>} Il treno creato.
 * @throws {ApiError} Se il numero del treno esiste già (409) o per altri errori DB (500).
 */
const createTrain = async ({ train_number, type, operator, last_position }) => {
    const query = 'INSERT INTO Train (train_number, type, operator, last_position) VALUES ($1, $2, $3, $4) RETURNING *';
    const values = [train_number, type, operator, last_position];
    try {
        const { rows } = await db.query(query, values);
        return rows[0];
    } catch (error) {
        if (error.code === '23505') {
            throw new ApiError(409, `Train with number "${train_number}" already exists.`);
        }
        console.error('Error in createTrain service:', error);
        throw new ApiError(500, 'Internal server error creating train.');
    }
};

/**
 * Recupera un treno specifico tramite il suo ID.
 * @param {number} trainId - L'ID del treno.
 * @returns {Promise<object>} L'oggetto treno.
 * @throws {ApiError} Se il treno non viene trovato (404).
 */
const getTrainById = async (trainId) => {
    const query = 'SELECT * FROM Train WHERE train_id = $1';
    try {
        const { rows, rowCount } = await db.query(query, [trainId]);
        if (rowCount === 0) {
            throw new ApiError(404, 'Train not found.');
        }
        return rows[0];
    } catch (error) {
        if (error instanceof ApiError) throw error;
        console.error('Error in getTrainById service:', error);
        throw new ApiError(500, 'Internal server error retrieving train.');
    }
};


/**
 * Aggiorna i dettagli di un treno esistente.
 * @param {number} trainId - L'ID del treno da aggiornare.
 * @param {object} updateData - Dati da aggiornare { train_number, type, operator }
 * @returns {Promise<object>} Il treno aggiornato.
 * @throws {ApiError} Se il treno non viene trovato (404), se il numero del treno aggiornato esiste già (409), o per altri errori DB (500).
 */
const updateTrain = async (trainId, { train_number, type, operator, last_position }) => {
    const existingTrain = await getTrainById(trainId);

    const newTrainNumber = train_number !== undefined ? train_number : existingTrain.train_number;
    const newType = type !== undefined ? type : existingTrain.type;
    const newOperator = operator !== undefined ? operator : existingTrain.operator;
    const newLastPosition = last_position !== undefined ? last_position : existingTrain.last_position;

    const query = 'UPDATE Train SET train_number = $1, type = $2, operator = $3, last_position = $4 WHERE train_id = $5 RETURNING *';
    const values = [newTrainNumber, newType, newOperator, newLastPosition, trainId];

    try {
        const { rows } = await db.query(query, values);
        return rows[0];
    } catch (error) {
        if (error.code === '23505') {
            throw new ApiError(409, `Train number "${newTrainNumber}" already exists.`);
        }
        console.error('Error in updateTrain service:', error);
        throw new ApiError(500, 'Internal server error updating train.');
    }
};

/**
 * Cancella un treno.
 * La cancellazione delle relative righe in TrainRoute è gestita da ON DELETE CASCADE.
 * @param {number} trainId - L'ID del treno da cancellare.
 * @returns {Promise<boolean>} true se il treno è stato cancellato, false altrimenti.
 * @throws {ApiError} Se il treno non viene trovato (404) o per altri errori DB (500).
 */
const deleteTrain = async (trainId) => {
    await getTrainById(trainId);

    const query = 'DELETE FROM Train WHERE train_id = $1';
    try {
        const { rowCount } = await db.query(query, [trainId]);
        return rowCount > 0;
    } catch (error) {
        console.error('Error in deleteTrain service:', error);
        throw new ApiError(500, 'Internal server error deleting train.');
    }
};

module.exports = {
    createTrain,
    getTrainById,
    getAllTrains,
    updateTrain,
    deleteTrain,
};