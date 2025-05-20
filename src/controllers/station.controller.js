const stationService = require('../services/station.service');

/**
 * Crea una nuova stazione.
 * Richiesta: POST /api/v1/stations
 */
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

/**
 * Elenca tutte le stazioni.
 * Richiesta: GET /api/v1/stations
 */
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
    } catch (error) {
        next(error);
    }
};

/**
 * Ottiene i dettagli di una stazione specifica.
 * Richiesta: GET /api/v1/stations/:stationId
 */
const getStationDetails = async (req, res, next) => {
    try {
        const { stationId } = req.params;
        const station = await stationService.getStationById(parseInt(stationId, 10));
        res.status(200).json({
            success: true,
            station
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Aggiorna i dettagli di una stazione specifica.
 * Richiesta: PUT /api/v1/stations/:stationId
 */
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

/**
 * Elimina una stazione specifica.
 * Richiesta: DELETE /api/v1/stations/:stationId
 */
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