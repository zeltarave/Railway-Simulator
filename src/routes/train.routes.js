const express = require('express');
const trainController = require('../controllers/train.controller');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const {
    trainIdValidator,
    createTrainValidator,
    updateTrainValidator,
    listTrainsValidator,
} = require('../validators/train.validator');

const { trainScopedRouteStopRouter } = require('./trainRoute.routes');

const router = express.Router();

// GET /api/v1/trains - Lista di tutti i treni (con paginazione, ordinamento, filtri)
router.get('/',
    listTrainsValidator,
    handleValidationErrors,
    trainController.listTrains
);

// POST /api/v1/trains - Crea un nuovo treno
router.post('/',
    createTrainValidator,
    handleValidationErrors,
    trainController.addNewTrain
);

// Routes nidificate sotto /api/v1/trains/:trainId/route-stops 
router.use('/:trainId/route-stops',
    trainIdValidator,
    handleValidationErrors,
    trainScopedRouteStopRouter
);


// GET /api/v1/trains/:trainId - Dettagli di un treno specifico
router.get('/:trainId',
    trainIdValidator,
    handleValidationErrors,
    trainController.getTrainDetails
);

// PUT /api/v1/trains/:trainId - Aggiorna un treno esistente
router.put('/:trainId',
    trainIdValidator,
    updateTrainValidator,
    handleValidationErrors,
    trainController.modifyTrain
);

// DELETE /api/v1/trains/:trainId - Cancella un treno
router.delete('/:trainId',
    trainIdValidator,
    handleValidationErrors,
    trainController.removeTrain
);

module.exports = router;