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

// GET /api/v1/stations - Lista di tutte le stazioni (con paginazione, ordinamento, filtri)
router.get('/',
    listStationsValidator,
    handleValidationErrors,
    stationController.listStations
);

// POST /api/v1/stations - Crea una nuova stazione
router.post('/',
    createStationValidator,
    handleValidationErrors,
    stationController.addNewStation
);

// GET /api/v1/stations/:stationId - Dettagli di una stazione specifica
router.get('/:stationId',
    stationIdValidator,
    handleValidationErrors,
    stationController.getStationDetails
);

// PUT /api/v1/stations/:stationId - Aggiorna una stazione esistente
router.put('/:stationId',
    stationIdValidator,
    updateStationValidator,
    handleValidationErrors,
    stationController.modifyStation
);

// DELETE /api/v1/stations/:stationId - Cancella una stazione
router.delete('/:stationId',
    stationIdValidator,
    handleValidationErrors,
    stationController.removeStation
);

module.exports = router;