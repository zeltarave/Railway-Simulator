const trainRouteService = require('../services/trainRoute.service');

/**
 * Aggiunge una fermata al percorso di un treno.
 * Richiesta: POST /api/v1/trains/:trainId/route-stops
 */
const addTrainStop = async (req, res, next) => {
    try {
        const { trainId } = req.params;
        const stopData = req.body;

        const newStop = await trainRouteService.addStopToTrainRoute(trainId, stopData);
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

        const routeStops = await trainRouteService.getTrainRouteByTrainId(trainId, options);
        res.status(200).json({
            success: true,
            train_id: trainId,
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

/**
 * Calcola e assegna il miglior binario disponibile a una specifica fermata del treno.
 * Richiesta: POST /api/v1/route-stops/:routeStopId/assign-best-platform
 */
const assignBestPlatformToRouteStop = async (req, res, next) => {
    try {
        const { routeStopId } = req.params;
        const updatedRouteStop = await trainRouteService.assignBestPlatformToStop(parseInt(routeStopId, 10));

        let message = `Miglior binario calcolato e assegnato (o confermato) per la fermata ${routeStopId}.`;
        if (updatedRouteStop.platform_id === null && routeStopId) { 
             message = `Nessun binario disponibile trovato per la fermata ${routeStopId}. platform_id non aggiornato.`;
        }
        
        res.status(200).json({
            success: true,
            message: message,
            stop: updatedRouteStop,
        });
    } catch (error) {
        next(error);
    }
};


module.exports = {
    addTrainStop,
    getTrainRoute,
    updateTrainStopDetails,
    removeTrainStop,
    assignBestPlatformToRouteStop
};
