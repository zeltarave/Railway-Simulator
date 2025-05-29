const levelCrossingService = require('../services/levelCrossing.service');

/**
 * Crea un nuovo passaggio a livello.
 * Richiesta: POST /api/v1/level-crossings
 */
const createNewLevelCrossing = async (req, res, next) => {
    try {
        const lcData = req.body;
        const newLevelCrossing = await levelCrossingService.createLevelCrossing(lcData);
        res.status(201).json({
            success: true,
            levelCrossing: newLevelCrossing,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Elenca tutti i passaggi a livello.
 * Richiesta: GET /api/v1/level-crossings
 */
const listLevelCrossings = async (req, res, next) => {
    try {
        const options = req.query;
        const result = await levelCrossingService.getAllLevelCrossings(options);
        res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Recupera i dettagli di un passaggio a livello specifico.
 * Richiesta: GET /api/v1/level-crossings/:lcId
 */
const getLevelCrossingDetails = async (req, res, next) => {
    try {
        const { lcId } = req.params;
        const levelCrossing = await levelCrossingService.getLevelCrossingById(parseInt(lcId, 10));
        res.status(200).json({
            success: true,
            levelCrossing,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Aggiorna i dettagli di un passaggio a livello specifico.
 * Richiesta: PUT /api/v1/level-crossings/:lcId
 */
const updateLevelCrossingDetails = async (req, res, next) => {
    try {
        const { lcId } = req.params;
        const updateData = req.body;

        const updatedLevelCrossing = await levelCrossingService.updateLevelCrossing(parseInt(lcId, 10), updateData);
        res.status(200).json({
            success: true,
            levelCrossing: updatedLevelCrossing,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Cancella un passaggio a livello specifico.
 * Richiesta: DELETE /api/v1/level-crossings/:lcId
 */
const removeLevelCrossing = async (req, res, next) => {
    try {
        const { lcId } = req.params;
        await levelCrossingService.deleteLevelCrossing(parseInt(lcId, 10));
        res.status(204).send();
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createNewLevelCrossing,
    listLevelCrossings,
    getLevelCrossingDetails,
    updateLevelCrossingDetails,
    removeLevelCrossing,
};
