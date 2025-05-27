const trainService = require('../services/train.service');

/**
 * Crea un nuovo treno.
 * Richiesta: POST /api/v1/trains
 */
const addNewTrain = async (req, res, next) => {
    try {
        const { train_id, type, operator, last_position } = req.body;
        const newTrain = await trainService.createTrain({ train_id, type, operator, last_position });
        res.status(201).json({
            success: true,
            train: newTrain,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Recupera tutte le informazioni sui treni.
 * Richiesta: GET /api/v1/trains
 */
const listTrains = async (req, res, next) => {
    try {
        const { limit, offset, sortBy, order } = req.query;
        const options = { limit, offset, sortBy, order };

        const result = await trainService.getAllTrains(options);
        res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Recupera i dettagli di un treno specifico.
 * Richiesta: GET /api/v1/trains/:trainId
 */
const getTrainDetails = async (req, res, next) => {
    console.log(`Retrieving details for train ID: ${req.params.trainId}`);
    try {
        const { trainId } = req.params;
        const train = await trainService.getTrainById(trainId);
        res.status(200).json({
            success: true,
            train,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Aggiorna i dettagli di un treno esistente.
 * Richiesta: PUT /api/v1/trains/:trainId
 */
const modifyTrain = async (req, res, next) => {
    try {
        const { trainId } = req.params;
        const updateData = req.body;

        const updatedTrain = await trainService.updateTrain(trainId, updateData);
        res.status(200).json({
            success: true,
            train: updatedTrain,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Rimuove un treno specifico.
 * Richiesta: DELETE /api/v1/trains/:trainId
 */
const removeTrain = async (req, res, next) => {
    try {
        const { trainId } = req.params; 
        await trainService.deleteTrain(trainId);
        res.status(204).send();
    } catch (error) {
        next(error);
    }
};

module.exports = {
    listTrains,
    getTrainDetails,
    addNewTrain,
    modifyTrain,
    removeTrain,
};