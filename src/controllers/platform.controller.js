const platformService = require('../services/platform.service');

const createNewPlatform = async (req, res, next) => {
    try {
        const { stationId } = req.params;
        const { platform_number, status } = req.body;

        const platformData = {
            station_id: parseInt(stationId, 10),
            platform_number,
            status,
        };
        const newPlatform = await platformService.createPlatform(platformData);
        res.status(201).json({
            success: true,
            platform: newPlatform,
        });
    } catch (error) {
        next(error);
    }
};

const listPlatformsForStation = async (req, res, next) => {
    try {
        const { stationId } = req.params;
        const { limit, offset, sortBy, order, status: statusFilter } = req.query; 
        
        const options = { limit, offset, sortBy, order };
        
        const result = await platformService.getPlatformsByStationId(parseInt(stationId, 10), options);

        if (statusFilter && result.platforms) {
             const filteredPlatforms = result.platforms.filter(p => p.status === statusFilter);
             res.status(200).json({
                success: true,
                station_id: parseInt(stationId, 10),
                platforms: filteredPlatforms,
                totalFiltered: filteredPlatforms.length,
                totalPlatforms: result.totalPlatforms,
                limit: result.limit,
                offset: result.offset
            });
        } else {
            res.status(200).json({
                success: true,
                station_id: parseInt(stationId, 10),
                ...result,
            });
        }
    } catch (error) {
        next(error);
    }
};

const getPlatformDetails = async (req, res, next) => {
    try {
        const { platformId } = req.params;
        const platform = await platformService.getPlatformById(parseInt(platformId, 10));
        res.status(200).json({
            success: true,
            platform,
        });
    } catch (error) {
        next(error);
    }
};

const updatePlatformDetails = async (req, res, next) => {
    try {
        const { platformId } = req.params;
        const updateData = req.body;

        const updatedPlatform = await platformService.updatePlatform(parseInt(platformId, 10), updateData);
        res.status(200).json({
            success: true,
            platform: updatedPlatform,
        });
    } catch (error) {
        next(error);
    }
};

const removePlatform = async (req, res, next) => {
    try {
        const { platformId } = req.params;
        await platformService.deletePlatform(parseInt(platformId, 10));
        res.status(204).send();
    } catch (error) {
        next(error);
    }
};

const assignTrainToPlatformController = async (req, res, next) => {
    try {
        const { platformId } = req.params;
        const { train_id } = req.body;

        const updatedPlatform = await platformService.assignTrainToPlatform(parseInt(platformId, 10), parseInt(train_id, 10));
        res.status(200).json({
            success: true,
            message: `Train ID ${train_id} assigned to platform ID ${platformId}.`,
            platform: updatedPlatform,
        });
    } catch (error) {
        next(error);
    }
};

const releasePlatformController = async (req, res, next) => {
    try {
        const { platformId } = req.params;
        const updatedPlatform = await platformService.releasePlatform(parseInt(platformId, 10));
        res.status(200).json({
            success: true,
            message: `Platform ID ${platformId} released.`,
            platform: updatedPlatform,
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createNewPlatform,
    listPlatformsForStation,
    getPlatformDetails,
    updatePlatformDetails,
    removePlatform,
    assignTrainToPlatformController,
    releasePlatformController,
};
