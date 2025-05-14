const express = require('express');
const stationController = require('../controllers/station.controller');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const { 
    stationIdValidator,
    createStationValidator,
    updateStationValidator,
    listStationsValidator 
} = require('../validators/station.validator');

const router = express.Router();

router.get('/',
    listStationsValidator,
    handleValidationErrors,
    stationController.listStations
);

router.post('/',
    createStationValidator,
    handleValidationErrors,
    stationController.addNewStation
);

router.get('/:stationId',
    stationIdValidator,
    handleValidationErrors,
    stationController.getStationDetails
);

router.put('/:stationId',
    stationIdValidator,
    updateStationValidator,
    handleValidationErrors,
    stationController.modifyStation
);

router.delete('/:stationId',
    stationIdValidator,
    handleValidationErrors,
    stationController.removeStation
);

module.exports = router;