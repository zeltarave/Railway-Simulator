const express = require('express');
const announcementController = require('../controllers/announcement.controller');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const {
    announcementIdParamValidator,
    createAnnouncementValidator,
    updateAnnouncementValidator,
    listAnnouncementsValidator,
} = require('../validators/announcement.validator');

const router = express.Router();

// GET /api/v1/announcements - Lista di tutti gli annunci
router.get('/',
    listAnnouncementsValidator,
    handleValidationErrors,
    announcementController.listAnnouncements
);

// POST /api/v1/announcements - Crea un nuovo annuncio
router.post('/',
    createAnnouncementValidator,
    handleValidationErrors,
    announcementController.createNewAnnouncement
);

// GET /api/v1/announcements/:announcementId - Dettagli di un annuncio specifico
router.get('/:announcementId',
    announcementIdParamValidator,
    handleValidationErrors,
    announcementController.getAnnouncementDetails
);

// PUT /api/v1/announcements/:announcementId - Aggiorna un annuncio esistente
router.put('/:announcementId',
    announcementIdParamValidator,
    updateAnnouncementValidator,
    handleValidationErrors,
    announcementController.updateAnnouncementDetails
);

// DELETE /api/v1/announcements/:announcementId - Cancella un annuncio
router.delete('/:announcementId',
    announcementIdParamValidator,
    handleValidationErrors,
    announcementController.removeAnnouncement
);

module.exports = router;
