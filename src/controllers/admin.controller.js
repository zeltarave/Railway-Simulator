const trainRouteService = require('../services/trainRoute.service');
const platformService = require('../services/platform.service');
const announcementService = require('../services/announcement.service');

/**
 * Aggiorna lo stato e altri dettagli di una specifica fermata del percorso di un treno.
 * Richiesta: POST /api/v1/admin/route-stops/:routeStopId/update-status
 */
const updateTrainRouteStopDetailsAdmin = async (req, res, next) => {
    try {
        const { routeStopId } = req.params;
        const updateData = req.body;

        const updatedStop = await trainRouteService.updateTrainStop(parseInt(routeStopId, 10), updateData);
        
        // TODO (Prossimo Passo): Emettere un evento WebSocket qui per notificare l'aggiornamento
        // es. webSocketService.emitTrainStatusUpdate(updatedStop);

        res.status(200).json({
            success: true,
            message: `Train route stop ID ${routeStopId} updated successfully.`,
            stop: updatedStop,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Assegna un treno a un binario (endpoint admin).
 * Richiesta: POST /api/v1/admin/platforms/:platformId/assign-train
 */
const adminAssignTrainToPlatform = async (req, res, next) => {
    try {
        const { platformId } = req.params;
        const { train_id } = req.body;

        const updatedPlatform = await platformService.assignTrainToPlatform(parseInt(platformId, 10), parseInt(train_id, 10));
        
        // TODO: Emettere un evento WebSocket per platformUpdate
        // es. webSocketService.emitPlatformUpdate(updatedPlatform);

        res.status(200).json({
            success: true,
            message: `Admin: Train ID ${train_id} assigned to platform ID ${platformId}.`,
            platform: updatedPlatform,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Libera un binario (endpoint admin).
 * Richiesta: POST /api/v1/admin/platforms/:platformId/release
 */
const adminReleasePlatform = async (req, res, next) => {
    try {
        const { platformId } = req.params;
        const updatedPlatform = await platformService.releasePlatform(parseInt(platformId, 10));

        // TODO: Emettere un evento WebSocket per platformUpdate
        // es. webSocketService.emitPlatformUpdate(updatedPlatform);

        res.status(200).json({
            success: true,
            message: `Admin: Platform ID ${platformId} released.`,
            platform: updatedPlatform,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Crea un nuovo annuncio (endpoint admin).
 * Richiesta: POST /api/v1/admin/announcements
 */
const adminCreateAnnouncement = async (req, res, next) => {
    try {
        const announcementData = req.body;
        const newAnnouncement = await announcementService.createAnnouncement(announcementData);

        // TODO: Emettere un evento WebSocket per stationAnnouncement
        // es. webSocketService.emitStationAnnouncement(newAnnouncement);

        res.status(201).json({
            success: true,
            message: 'Admin: Announcement created successfully.',
            announcement: newAnnouncement,
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    updateTrainRouteStopDetailsAdmin,
    adminAssignTrainToPlatform,
    adminReleasePlatform,
    adminCreateAnnouncement,
};
