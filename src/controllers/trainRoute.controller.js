const trainRouteService = require('../services/trainRoute.service');
const ApiError = require('../utils/ApiError');

/**
 * Aggiunge una fermata al percorso di un treno.
 * Richiesta: POST /api/v1/trains/:trainId/route-stops
 */
const addTrainStop = async (req, res, next) => {
    try {
        const { trainId } = req.params;
        const stopData = req.body;

        const newStop = await trainRouteService.addStopToTrainRoute(parseInt(trainId, 10), stopData);
        res.status(201).json({
            success: true,
            stop: newStop,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Recupera tutte le fermate per un dato treno.
 * Richiesta: GET /api/v1/trains/:trainId/route-stops
 */
const getTrainRoute = async (req, res, next) => {
    try {
        const { trainId } = req.params;
        const { sortBy, order } = req.query;
        const options = { sortBy, order };

        const routeStops = await trainRouteService.getTrainRouteByTrainId(parseInt(trainId, 10), options);
        res.status(200).json({
            success: true,
            train_id: parseInt(trainId, 10),
            route_stops: routeStops,
            count: routeStops.length,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Aggiorna i dettagli di una specifica fermata del percorso.
 * Richiesta: PUT /api/v1/route-stops/:routeStopId
 */
const updateTrainStopDetails = async (req, res, next) => {
    try {
        const { routeStopId } = req.params;
        const updateData = req.body;

        const updatedStop = await trainRouteService.updateTrainStop(parseInt(routeStopId, 10), updateData);
        res.status(200).json({
            success: true,
            stop: updatedStop,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Rimuove una specifica fermata del percorso di un treno.
 * Richiesta: DELETE /api/v1/route-stops/:routeStopId
 */
const removeTrainStop = async (req, res, next) => {
    try {
        const { routeStopId } = req.params;
        await trainRouteService.removeTrainStop(parseInt(routeStopId, 10));
        res.status(204).send();
    } catch (error) {
        next(error);
    }
};


module.exports = {
    addTrainStop,
    getTrainRoute,
    updateTrainStopDetails,
    removeTrainStop,
};
