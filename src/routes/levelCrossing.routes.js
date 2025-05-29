const express = require('express');
const levelCrossingController = require('../controllers/levelCrossing.controller');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const {
    lcIdParamValidator,
    createLevelCrossingValidator,
    updateLevelCrossingValidator,
    listLevelCrossingsValidator,
} = require('../validators/levelCrossing.validator');

const router = express.Router();

// GET /api/v1/level-crossings - Lista di tutti i passaggi a livello
router.get('/',
    listLevelCrossingsValidator,
    handleValidationErrors,
    levelCrossingController.listLevelCrossings
);

// POST /api/v1/level-crossings - Crea un nuovo passaggio a livello
router.post('/',
    createLevelCrossingValidator,
    handleValidationErrors,
    levelCrossingController.createNewLevelCrossing
);

// GET /api/v1/level-crossings/:lcId - Dettagli di un passaggio a livello specifico
router.get('/:lcId',
    lcIdParamValidator,
    handleValidationErrors,
    levelCrossingController.getLevelCrossingDetails
);

// PUT /api/v1/level-crossings/:lcId - Aggiorna un passaggio a livello esistente
router.put('/:lcId',
    lcIdParamValidator,
    updateLevelCrossingValidator,
    handleValidationErrors,
    levelCrossingController.updateLevelCrossingDetails
);

// DELETE /api/v1/level-crossings/:lcId - Cancella un passaggio a livello
router.delete('/:lcId',
    lcIdParamValidator,
    handleValidationErrors,
    levelCrossingController.removeLevelCrossing
);

module.exports = router;