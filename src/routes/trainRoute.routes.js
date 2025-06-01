const express = require('express');
const trainRouteController = require('../controllers/trainRoute.controller');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const {
    routeStopIdParamValidator,
    addStopValidator,
    updateStopValidator,
    listTrainRouteStopsValidator,
} = require('../validators/trainRoute.validator');

const trainScopedRouter = express.Router({ mergeParams: true });

// --- Routes nidificate sotto /api/v1/trains/:trainId ---

// POST /api/v1/trains/:trainId/route-stops - Aggiunge una fermata al percorso di un treno
trainScopedRouter.post('/',
    addStopValidator,
    handleValidationErrors,
    trainRouteController.addTrainStop
);

// GET /api/v1/trains/:trainId/route-stops - Recupera tutte le fermate per un treno
trainScopedRouter.get('/',
    listTrainRouteStopsValidator,
    handleValidationErrors,
    trainRouteController.getTrainRoute
);


// --- Routes che operano su /api/v1/route-stops/:routeStopId ---
const stopSpecificRouter = express.Router();

// PUT /api/v1/route-stops/:routeStopId - Aggiorna una specifica fermata
stopSpecificRouter.put('/:routeStopId',
    routeStopIdParamValidator,
    updateStopValidator,
    handleValidationErrors,
    trainRouteController.updateTrainStopDetails
);

// DELETE /api/v1/route-stops/:routeStopId - Cancella una specifica fermata
stopSpecificRouter.delete('/:routeStopId',
    routeStopIdParamValidator,
    handleValidationErrors,
    trainRouteController.removeTrainStop
);

stopSpecificRouter.post('/:routeStopId/assign-best-platform',
    routeStopIdParamValidator,
    handleValidationErrors,
    trainRouteController.assignBestPlatformToRouteStop
);


module.exports = {
    trainScopedRouteStopRouter: trainScopedRouter,
    stopSpecificRouter: stopSpecificRouter
};
