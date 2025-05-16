const express = require('express');
const stationController = require('../controllers/station.controller');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const { 
    stationIdValidator,
    createStationValidator,
    updateStationValidator,
    listStationsValidator 
} = require('../validators/station.validator');

const stationPlatformRouter = require('./stationPlatform.routes');
const { stationIdParamValidator: stationIdForPlatformSubroutes } = require('../validators/platform.validator');


const router = express.Router();

// GET /api/v1/stations
router.get('/',
    listStationsValidator,
    handleValidationErrors,
    stationController.listStations
);

// POST /api/v1/stations
router.post('/',
    createStationValidator,
    handleValidationErrors,
    stationController.addNewStation
);

// --- Routes per i binari di una stazione specifica ---
router.use('/:stationId/platforms',
    stationIdForPlatformSubroutes,
    handleValidationErrors,
    stationPlatformRouter
);

// GET /api/v1/stations/:stationId
router.get('/:stationId',
    stationIdValidator, 
    handleValidationErrors,
    stationController.getStationDetails
);

// PUT /api/v1/stations/:stationId
router.put('/:stationId',
    stationIdValidator,
    updateStationValidator,
    handleValidationErrors,
    stationController.modifyStation
);

// DELETE /api/v1/stations/:stationId
router.delete('/:stationId',
    stationIdValidator,
    handleValidationErrors,
    stationController.removeStation
);

module.exports = router;
