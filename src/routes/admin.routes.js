// src/routes/admin.routes.js
const express = require('express');
const adminController = require('../controllers/admin.controller');
const { handleValidationErrors } = require('../middleware/validation.middleware');

const {
    routeStopIdParamValidator: adminRouteStopIdParamValidator,
    updateRouteStopStatusValidator,
} = require('../validators/admin.validator');

const { platformIdParamValidator: adminPlatformIdParamValidator,
        assignTrainValidator 
} = require('../validators/platform.validator');

const { createAnnouncementValidator: adminCreateAnnouncementValidator } = require('../validators/announcement.validator');

const router = express.Router();

// POST /api/v1/admin/route-stops/:routeStopId/update-status - Aggiorna lo stato di un treno in una fermata
router.post('/route-stops/:routeStopId/update-status',
    adminRouteStopIdParamValidator,
    updateRouteStopStatusValidator,
    handleValidationErrors,
    adminController.updateTrainRouteStopDetailsAdmin
);

// POST /api/v1/admin/platforms/:platformId/assign-train - Assegna un treno a un binario
router.post('/platforms/:platformId/assign-train',
    adminPlatformIdParamValidator,
    assignTrainValidator, // Dal platform.validator.js
    handleValidationErrors,
    adminController.adminAssignTrainToPlatform
);

// POST /api/v1/admin/platforms/:platformId/release - Rilascia un binario
router.post('/platforms/:platformId/release',
    adminPlatformIdParamValidator,
    handleValidationErrors,
    adminController.adminReleasePlatform
);

// POST /api/v1/admin/announcements - Crea un annuncio
router.post('/announcements',
    adminCreateAnnouncementValidator,
    handleValidationErrors,
    adminController.adminCreateAnnouncement
);

module.exports = router;
