const express = require('express');
const platformController = require('../controllers/platform.controller');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const {
    platformIdParamValidator,
    updatePlatformValidator,
    assignTrainValidator,
    createPlatformValidator,
} = require('../validators/platform.validator');

const router = express.Router();


// GET /api/v1/platforms/:platformId - Dettagli di un binario specifico
router.get('/:platformId',
    platformIdParamValidator,
    handleValidationErrors,
    platformController.getPlatformDetails
);

// PUT /api/v1/platforms/:platformId - Aggiorna un binario esistente
router.put('/:platformId',
    platformIdParamValidator,
    updatePlatformValidator,
    handleValidationErrors,
    platformController.updatePlatformDetails
);

// DELETE /api/v1/platforms/:platformId - Cancella un binario
router.delete('/:platformId',
    platformIdParamValidator,
    handleValidationErrors,
    platformController.removePlatform
);

// POST /api/v1/platforms/:platformId/assign-train - Assegna un treno a un binario
router.post('/:platformId/assign-train',
    platformIdParamValidator,
    assignTrainValidator,
    handleValidationErrors,
    platformController.assignTrainToPlatformController
);

// POST /api/v1/platforms/:platformId/release - Libera un binario
router.post('/:platformId/release',
    platformIdParamValidator,
    handleValidationErrors,
    platformController.releasePlatformController
);

module.exports = router;