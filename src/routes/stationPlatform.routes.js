const express = require('express');
const platformController = require('../controllers/platform.controller');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const {
    createPlatformValidator,
    listPlatformsValidator,
} = require('../validators/platform.validator');

const router = express.Router({ mergeParams: true });

// GET /api/v1/stations/:stationId/platforms - Lista dei binari per una stazione
router.get('/',
    listPlatformsValidator,
    handleValidationErrors,
    platformController.listPlatformsForStation
);

// POST /api/v1/stations/:stationId/platforms - Crea un nuovo binario per una stazione
router.post('/',
    createPlatformValidator,
    handleValidationErrors,
    platformController.createNewPlatform
);

module.exports = router;
