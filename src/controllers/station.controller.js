const stationService = require('../services/station.service');
const ApiError = require('../utils/ApiError');

const listStations = async (req, res, next) => {
    try {
        const { limit, offset, sortBy, order } = req.query;
        const options = {
            limit: limit ? parseInt(limit, 10) : undefined,
            offset: offset ? parseInt(offset, 10) : undefined,
            sortBy: sortBy,
            order: order
        };
        const result = await stationService.getAllStations(options);
        res.status(200).json({
            success: true,
            ...result
        });
        res.status(200).json(stations);
    } catch (error) {
        next(error);
    }
};

const getStationDetails = async (req, res, next) => {
    try {
        const { stationId } = req.params;
        const station = await stationService.getStationById(parse(stationId, 10));
        if (!station) {
            throw new ApiError(404, 'Station not found');
        }
        res.status(200).json({
            success: true,
            station
        });
    } catch (error) {
        next(error);
    }
};

const addNewStation = async (req, res, next) => {
    try {
        const { name, city, country_code } = req.body;
        const station = await stationService.createStation({ name, city, country_code });
        res.status(201).json({
            success: true,
            station
        });
    } catch (error) {
        next(error);
    }
};

const modifyStation = async (req, res, next) => {
    try {
        const { stationId } = req.params;
        const stationData = req.body;
        const updatedStation = await stationService.updateStation(parseInt(stationId, 10), stationData);

        res.status(200).json({
            success: true,
            station: updatedStation
        });
    } catch (error) {
        next(error);
    }
};

const removeStation = async (req, res, next) => {
    try {
        const { stationId } = req.params;
        await stationService.deleteStation(parseInt(stationId, 10));
        res.status(204).send();
    } catch (error) {
        next(error);
    }
};

module.exports = {
    listStations,
    getStationDetails,
    addNewStation,
    modifyStation,
    removeStation
};