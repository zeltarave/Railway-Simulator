const announcementService = require('../services/announcement.service');

const createNewAnnouncement = async (req, res, next) => {
    try {
        const announcementData = req.body;
        const newAnnouncement = await announcementService.createAnnouncement(announcementData);
        res.status(201).json({
            success: true,
            announcement: newAnnouncement,
        });
    } catch (error) {
        next(error);
    }
};

const listAnnouncements = async (req, res, next) => {
    try {
        const options = req.query;
        const result = await announcementService.getAllAnnouncements(options);
        res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        next(error);
    }
};

const getAnnouncementDetails = async (req, res, next) => {
    try {
        const { announcementId } = req.params;
        const announcement = await announcementService.getAnnouncementById(parseInt(announcementId, 10));
        res.status(200).json({
            success: true,
            announcement,
        });
    } catch (error) {
        next(error);
    }
};

const updateAnnouncementDetails = async (req, res, next) => {
    try {
        const { announcementId } = req.params;
        const updateData = req.body;

        const updatedAnnouncement = await announcementService.updateAnnouncement(parseInt(announcementId, 10), updateData);
        res.status(200).json({
            success: true,
            announcement: updatedAnnouncement,
        });
    } catch (error) {
        next(error);
    }
};

const removeAnnouncement = async (req, res, next) => {
    try {
        const { announcementId } = req.params;
        await announcementService.deleteAnnouncement(parseInt(announcementId, 10));
        res.status(204).send(); 
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createNewAnnouncement,
    listAnnouncements,
    getAnnouncementDetails,
    updateAnnouncementDetails,
    removeAnnouncement,
};
