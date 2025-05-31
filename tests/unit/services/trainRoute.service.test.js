const trainRouteService = require('../../../src/services/trainRoute.service');
const db = require('../../../src/config/db.config');
const trainService = require('../../../src/services/train.service');
const stationService = require('../../../src/services/station.service');
const platformService = require('../../../src/services/platform.service');
const ApiError = require('../../../src/utils/ApiError');

const { FOREIGN_KEY_VIOLATION_PSQL_CODE, UNIQUE_VIOLATION_PSQL_CODE } = require('../../../src/utils/constants');

jest.mock('../../../src/config/db.config', () => ({
    query: jest.fn(),
}));

jest.mock('../../../src/services/train.service', () => ({
    getTrainById: jest.fn(),
}));

jest.mock('../../../src/services/station.service', () => ({
    getStationById: jest.fn(),
}));

jest.mock('../../../src/services/platform.service', () => ({
    getPlatformById: jest.fn(),
    findAvailablePlatform: jest.fn(),
}));

describe('TrainRoute Service - Unit Tests', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('addStopToTrainRoute', () => {
        const trainId = 1;
        const baseStopData = {
            from_station_id: 10,
            to_station_id: 20,
            sequence_number: 1,
            scheduled_departure_time: '2025-01-01T10:00:00Z',
            status: 'SCHEDULED',
        };

        const mockCreatedStopBase = { route_stop_id: 1, train_id: trainId, ...baseStopData };

        beforeEach(() => {
            trainService.getTrainById.mockResolvedValue({ train_id: trainId, });
            stationService.getStationById.mockResolvedValue({ from_station_id: baseStopData.from_station_id, to_station_id: baseStopData.to_station_id, name: 'S1' });
            platformService.getPlatformById.mockResolvedValue({ platform_id: 5, platform_number: '1A' });
        });

        it('should add a stop with platform_id and return it successfully', async () => {
            const stopDataWithPlatform = { ...baseStopData, platform_id: 5, notes: 'Con binario' };
            const mockReturn = { ...mockCreatedStopBase, ...stopDataWithPlatform };
            db.query.mockResolvedValueOnce({ rows: [mockReturn], rowCount: 1 });

            const result = await trainRouteService.addStopToTrainRoute(trainId, stopDataWithPlatform);

            expect(result).toEqual(mockReturn);
            expect(trainService.getTrainById).toHaveBeenCalledWith(trainId);
            expect(stationService.getStationById).toHaveBeenCalledWith(stopDataWithPlatform.to_station_id);
            expect(platformService.getPlatformById).toHaveBeenCalledWith(stopDataWithPlatform.platform_id);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO TrainRoute'),
                [
                    trainId,
                    stopDataWithPlatform.from_station_id,
                    stopDataWithPlatform.to_station_id,
                    stopDataWithPlatform.sequence_number,
                    stopDataWithPlatform.platform_id,
                    null,
                    stopDataWithPlatform.scheduled_departure_time,
                    stopDataWithPlatform.status,
                    stopDataWithPlatform.notes
                ]
            );
        });

        it('should add a stop without platform_id (null) and return it successfully', async () => {
            const stopDataNoPlatform = { ...baseStopData, platform_id: null };
            const mockReturn = { ...mockCreatedStopBase, ...stopDataNoPlatform };
            db.query.mockResolvedValueOnce({ rows: [mockReturn], rowCount: 1 });


            const result = await trainRouteService.addStopToTrainRoute(trainId, stopDataNoPlatform);

            expect(result).toEqual(mockReturn);
            expect(platformService.getPlatformById).not.toHaveBeenCalled();
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO TrainRoute'),
                expect.arrayContaining([null])
            );
        });

        it('should add a stop with undefined platform_id (defaulting to null) and return it successfully', async () => {
            const stopDataUndefinedPlatform = { ...baseStopData };
            const mockReturn = { ...mockCreatedStopBase, platform_id: null };
            db.query.mockResolvedValueOnce({ rows: [mockReturn], rowCount: 1 });

            const result = await trainRouteService.addStopToTrainRoute(trainId, stopDataUndefinedPlatform);
            expect(result.platform_id).toBeNull();
            expect(platformService.getPlatformById).not.toHaveBeenCalled();
        });


        it('should throw ApiError if provided platform_id does not exist', async () => {
            const stopDataWithInvalidPlatform = { ...baseStopData, platform_id: 999 };
            platformService.getPlatformById.mockRejectedValueOnce(new ApiError(404, 'Platform not found.'));

            await expect(trainRouteService.addStopToTrainRoute(trainId, stopDataWithInvalidPlatform))
                .rejects.toThrow(new ApiError(404, 'Platform not found.'));
            expect(platformService.getPlatformById).toHaveBeenCalledWith(999);
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError if train does not exist', async () => {
            trainService.getTrainById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Train not found.'));

            await expect(trainRouteService.addStopToTrainRoute(trainId, baseStopData))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
            expect(stationService.getStationById).not.toHaveBeenCalled();
        });

        it('should throw ApiError if station does not exist', async () => {
            stationService.getStationById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Station not found.'));

            await expect(trainRouteService.addStopToTrainRoute(trainId, baseStopData))
                .rejects.toThrow(new ApiError(404, 'Station not found.'));
        });

        it('should throw ApiError 409 for unique constraint violation (sequence_number)', async () => {
            const dbError = new Error('duplicate key value violates unique constraint "trainroute_train_id_sequence_number_key"');
            dbError.code = UNIQUE_VIOLATION_PSQL_CODE;
            dbError.constraint = 'trainroute_train_id_sequence_number_key';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.addStopToTrainRoute(trainId, baseStopData))
                .rejects.toThrow(new ApiError(409, `Train route stop with train ID ${trainId} and sequence number ${baseStopData.sequence_number} already exists.`));
        });

        it('should throw ApiError 409 for unique constraint violation (train_id, station_id)', async () => {
            const dbError = new Error('duplicate key value violates unique constraint "trainroute_train_id_station_id_key"');
            dbError.code = UNIQUE_VIOLATION_PSQL_CODE;
            dbError.constraint = 'trainroute_train_id_station_id_key';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.addStopToTrainRoute(trainId, baseStopData))
                .rejects.toThrow(new ApiError(409, `Train ${trainId} already has a stop at station ID ${baseStopData.to_station_id}. If multiple stops are needed, sequence numbers must differ.`));
        });


        it('should throw ApiError 400 for foreign key violation on platform_id if platformService check somehow passed but DB fails', async () => {
            const stopDataWithPlatform = { ...baseStopData, platform_id: 5 };
            const dbError = new Error('insert or update on table "trainroute" violates foreign key constraint "trainroute_platform_id_fkey"');
            dbError.code = FOREIGN_KEY_VIOLATION_PSQL_CODE;
            dbError.constraint = 'trainroute_platform_id_fkey';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.addStopToTrainRoute(trainId, stopDataWithPlatform))
                .rejects.toThrow(new ApiError(400, `Invalid platform_id: ${stopDataWithPlatform.platform_id}. Platform does not exist or is not valid.`));
        });

        it('should throw ApiError 500 for other database errors during insert', async () => {
            const dbError = new Error('Some other DB error');
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.addStopToTrainRoute(trainId, baseStopData))
                .rejects.toThrow(new ApiError(500, 'Internal server error adding stop to train route.'));
        });
    });

    describe('getTrainRouteByTrainId', () => {
        const trainId = 1;
        const mockRouteStops = [
            { route_stop_id: 1, train_id: trainId, station_id: 10, sequence_number: 1, status: 'SCHEDULED' },
            { route_stop_id: 2, train_id: trainId, station_id: 20, sequence_number: 2, status: 'SCHEDULED' },
        ];
        beforeEach(() => {
             trainService.getTrainById.mockResolvedValue({ train_id: trainId });
        });

        it('should return all route stops for a train, sorted by sequence_number by default', async () => {
            db.query.mockResolvedValueOnce({ rows: mockRouteStops, rowCount: mockRouteStops.length });
            const result = await trainRouteService.getTrainRouteByTrainId(trainId);
            expect(result).toEqual(mockRouteStops);
            expect(db.query).toHaveBeenCalledWith(expect.stringContaining(`ORDER BY sequence_number ASC`),[trainId]);
        });

        it('should return an empty array if train exists but has no route stops', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const result = await trainRouteService.getTrainRouteByTrainId(trainId);
            expect(result).toEqual([]);
        });

        it('should throw ApiError 404 if train does not exist', async () => {
            trainService.getTrainById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Train not found.'));
            await expect(trainRouteService.getTrainRouteByTrainId(999))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should use provided sortBy and order options', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const options = { sortBy: 'status', order: 'DESC' };
            await trainRouteService.getTrainRouteByTrainId(trainId, options);
            expect(db.query).toHaveBeenCalledWith(expect.stringContaining(`ORDER BY ${options.sortBy} ${options.order}`),[trainId]);
        });

        it('should throw ApiError 500 for database errors', async () => {
            const dbError = new Error('DB query failed');
            db.query.mockRejectedValueOnce(dbError);
            await expect(trainRouteService.getTrainRouteByTrainId(trainId))
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving train route.'));
        });
    });

    describe('getTrainStopById', () => {
        const routeStopId = 1;
        const mockStop = { route_stop_id: routeStopId, train_id: 1, station_id: 10, sequence_number: 1 };

        it('should return a train route stop if found', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockStop], rowCount: 1 });
            const result = await trainRouteService.getTrainStopById(routeStopId);
            expect(result).toEqual(mockStop);
            expect(db.query).toHaveBeenCalledWith('SELECT * FROM TrainRoute WHERE route_stop_id = $1', [routeStopId]);
        });

        it('should throw ApiError 404 if train route stop not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(trainRouteService.getTrainStopById(999))
                .rejects.toThrow(new ApiError(404, `Train route stop with ID 999 not found.`));
        });

        it('should throw ApiError 500 for other database errors', async () => {
            const dbError = new Error('DB connection error');
            db.query.mockRejectedValueOnce(dbError);
            await expect(trainRouteService.getTrainStopById(routeStopId))
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving train stop.'));
        });
    });


    describe('updateTrainStop', () => {
        const routeStopId = 1;
        const baseUpdateData = { status: 'ARRIVED', actual_arrival_time: '2025-01-01T10:05:00Z' };

        beforeEach(() => {
            platformService.getPlatformById.mockResolvedValue({ platform_id: 7, platform_number: 'P7' });
        });

        it('should update stop with platform_id and return it successfully', async () => {
            const updateDataWithPlatform = { ...baseUpdateData, platform_id: 7 };
            const mockUpdatedStop = { route_stop_id: routeStopId, ...updateDataWithPlatform };
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStop], rowCount: 1 });

            const result = await trainRouteService.updateTrainStop(routeStopId, updateDataWithPlatform);

            expect(result).toEqual(mockUpdatedStop);
            expect(platformService.getPlatformById).toHaveBeenCalledWith(updateDataWithPlatform.platform_id);
            const receivedQuery = db.query.mock.calls[0][0].trim().replace(/\s+/g, ' ');
            expect(receivedQuery).toContain('"platform_id" = $1');
            expect(receivedQuery).toContain('"actual_arrival_time" = $2');
            expect(receivedQuery).toContain('"status" = $3');
            expect(db.query.mock.calls[0][1]).toEqual([
                updateDataWithPlatform.platform_id,
                updateDataWithPlatform.actual_arrival_time,
                updateDataWithPlatform.status,
                routeStopId
            ]);
        });

        it('should update stop with platform_id as null successfully', async () => {
            const updateDataNullPlatform = { ...baseUpdateData, platform_id: null };
            const mockUpdatedStop = { route_stop_id: routeStopId, ...updateDataNullPlatform };
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStop], rowCount: 1 });

            const result = await trainRouteService.updateTrainStop(routeStopId, updateDataNullPlatform);

            expect(result).toEqual(mockUpdatedStop);
            expect(platformService.getPlatformById).not.toHaveBeenCalled();
            const receivedQuery = db.query.mock.calls[0][0].trim().replace(/\s+/g, ' ');
            expect(receivedQuery).toContain('"platform_id" = $1');
            expect(db.query.mock.calls[0][1]).toEqual(expect.arrayContaining([null, updateDataNullPlatform.actual_arrival_time, updateDataNullPlatform.status, routeStopId]));
        });

        it('should throw ApiError if updating with a non-existent platform_id', async () => {
            const updateDataInvalidPlatform = { ...baseUpdateData, platform_id: 999 };
            platformService.getPlatformById.mockRejectedValueOnce(new ApiError(404, 'Platform not found.'));

            await expect(trainRouteService.updateTrainStop(routeStopId, updateDataInvalidPlatform))
                .rejects.toThrow(new ApiError(404, 'Platform not found.'));
            expect(platformService.getPlatformById).toHaveBeenCalledWith(999);
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError 400 if no valid fields are provided for update', async () => {
            await expect(trainRouteService.updateTrainStop(routeStopId, {}))
                .rejects.toThrow(new ApiError(400, 'No valid fields provided for update.'));
        });

        it('should throw ApiError 404 if train route stop is not found for update', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainRouteService.updateTrainStop(999, baseUpdateData))
                .rejects.toThrow(new ApiError(404, `Train route stop with ID 999 not found.`));
        });

        it('should throw ApiError 400 for invalid platform_id (foreign key violation) if platformService check passed but DB fails', async () => {
            const updateDataWithPlatform = { ...baseUpdateData, platform_id: 7 };
            const dbError = new Error('FK violation on platform_id');
            dbError.code = FOREIGN_KEY_VIOLATION_PSQL_CODE;
            dbError.constraint = 'trainroute_platform_id_fkey';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.updateTrainStop(routeStopId, updateDataWithPlatform))
                .rejects.toThrow(new ApiError(400, `Invalid platform_id: ${updateDataWithPlatform.platform_id}. Platform does not exist or is not valid.`));
        });

        it('should throw ApiError 400 for invalid status enum value', async () => {
            const invalidStatusUpdate = { status: 'INVALID_STATUS_VALUE' };
            const dbError = new Error('invalid input for enum train_route_status');
            dbError.code = '22P02';
            dbError.message = 'invalid input value for enum train_route_status: "INVALID_STATUS_VALUE"';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.updateTrainStop(routeStopId, invalidStatusUpdate))
                .rejects.toThrow(new ApiError(400, `Invalid status value provided. Allowed values are: SCHEDULED, ON_TIME, etc.`));
        });

        it('should throw ApiError 500 for other database errors during update', async () => {
            const dbError = new Error('Some other DB error during update');
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.updateTrainStop(routeStopId, baseUpdateData))
                .rejects.toThrow(new ApiError(500, 'Internal server error updating train stop.'));
        });

        it('should correctly build SET clauses for multiple fields', async () => {
            const multiUpdateData = {
                platform_id: 2,
                delay_arrival_minutes: 10,
                notes: 'Late due to signal issue'
            };
            const mockResult = { route_stop_id: routeStopId, ...multiUpdateData };
            db.query.mockResolvedValueOnce({ rows: [mockResult], rowCount: 1 });
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: 2 });

            await trainRouteService.updateTrainStop(routeStopId, multiUpdateData);

            const receivedQuery = db.query.mock.calls[0][0].trim().replace(/\s+/g, ' ');
            expect(receivedQuery).toContain('"platform_id" = $1');
            expect(receivedQuery).toContain('"delay_arrival_minutes" = $2');
            expect(receivedQuery).toContain('"notes" = $3');
            expect(receivedQuery).toContain(`WHERE route_stop_id = $4`);
            expect(db.query.mock.calls[0][1]).toEqual([
                multiUpdateData.platform_id,
                multiUpdateData.delay_arrival_minutes,
                multiUpdateData.notes,
                routeStopId
            ]);
        });
    });

    describe('removeTrainStop', () => {
        const routeStopId = 1;
        const mockExistingStop = { route_stop_id: routeStopId, train_id: 1, station_id: 10 };

        beforeEach(() => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingStop], rowCount: 1 });
        });

        it('should return true if train route stop is found and deleted successfully', async () => {
            db.query.mockResolvedValueOnce({ rowCount: 1 });

            const result = await trainRouteService.removeTrainStop(routeStopId);

            expect(result).toBe(true);
            expect(db.query).toHaveBeenCalledTimes(2);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM TrainRoute WHERE route_stop_id = $1');
            expect(db.query.mock.calls[1][0]).toBe('DELETE FROM TrainRoute WHERE route_stop_id = $1');
        });

        it('should throw ApiError 404 if train route stop to delete is not found (from getTrainStopById)', async () => {
            db.query.mockReset();
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainRouteService.removeTrainStop(999))
                .rejects.toThrow(new ApiError(404, `Train route stop with ID 999 not found.`));
            expect(db.query).toHaveBeenCalledTimes(1);
        });

        it('should return false if delete operation affects no rows (e.g., race condition)', async () => {
            db.query.mockResolvedValueOnce({ rowCount: 0 });

            const result = await trainRouteService.removeTrainStop(routeStopId);
            expect(result).toBe(false);
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 500 for DB errors during delete operation', async () => {
            const dbError = new Error('DB error during delete');
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.removeTrainStop(routeStopId))
                .rejects.toThrow(new ApiError(500, 'Internal server error removing train stop.'));
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 500 if getTrainStopById fails with a generic DB error', async () => {
            db.query.mockReset();
            const dbError = new Error('Generic DB error from getTrainStopById');
            db.query.mockRejectedValueOnce(dbError); 

            await expect(trainRouteService.removeTrainStop(routeStopId))
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving train stop.'));
            expect(db.query).toHaveBeenCalledTimes(1);
        });
    });

    describe('assignBestPlatformToStop', () => {
        const routeStopId = 1;
        const mockRouteStop = {
            route_stop_id: routeStopId,
            train_id: 10,
            from_station_id: 15,
            to_station_id: 20,
            platform_id: null,
            status: 'SCHEDULED'
        };
        const mockAvailablePlatform = {
            platform_id: 5,
            station_id: 20,
            platform_number: 'P5',
            status: 'AVAILABLE'
        };
        const mockUpdatedRouteStopWithPlatform = {
            ...mockRouteStop,
            platform_id: mockAvailablePlatform.platform_id
        };

        beforeEach(() => {
            db.query.mockReset();
            if (platformService && typeof platformService.findAvailablePlatform === 'function' && platformService.findAvailablePlatform.mockReset) {
                 platformService.findAvailablePlatform.mockReset();
            }
        });

        it('should assign an available platform and return the updated route stop', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 });
            platformService.findAvailablePlatform.mockResolvedValueOnce(mockAvailablePlatform);
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedRouteStopWithPlatform], rowCount: 1 });


            const result = await trainRouteService.assignBestPlatformToStop(routeStopId);

            expect(result).toEqual(mockUpdatedRouteStopWithPlatform);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM TrainRoute WHERE route_stop_id = $1');
            expect(db.query.mock.calls[0][1]).toEqual([routeStopId]);
            expect(platformService.findAvailablePlatform).toHaveBeenCalledWith(mockRouteStop.to_station_id);
            expect(db.query.mock.calls[1][0]).toContain('UPDATE TrainRoute SET "platform_id" = $1 WHERE route_stop_id = $2');
            expect(db.query.mock.calls[1][1]).toEqual([mockAvailablePlatform.platform_id, routeStopId]);
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 409 and log a warning if no platform is available', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 });
            platformService.findAvailablePlatform.mockResolvedValueOnce(null);
            
            const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

            const expectedErrorMessage = `No available platform at station ${mockRouteStop.to_station_id} for route stop ${routeStopId}.`;
            await expect(trainRouteService.assignBestPlatformToStop(routeStopId))
                .rejects.toThrow(new ApiError(409, expectedErrorMessage));

            expect(db.query).toHaveBeenCalledWith('SELECT * FROM TrainRoute WHERE route_stop_id = $1', [routeStopId]);
            expect(platformService.findAvailablePlatform).toHaveBeenCalledWith(mockRouteStop.to_station_id);

            expect(consoleWarnSpy).toHaveBeenCalledWith(
                `Nessun binario disponibile trovato per la fermata ${routeStopId} alla stazione ${mockRouteStop.to_station_id}. platform_id non aggiornato.`
            );
            
            expect(db.query.mock.calls.length).toBe(1);

            consoleWarnSpy.mockRestore();
        });

        it('should throw ApiError if getTrainStopById fails (e.g., stop not found)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainRouteService.assignBestPlatformToStop(999))
                .rejects.toThrow(new ApiError(404, `Train route stop with ID 999 not found.`));
            expect(platformService.findAvailablePlatform).not.toHaveBeenCalled();
        });

        it('should throw ApiError if getTrainStopById fails with a generic DB error', async () => {
            const dbError = new Error('Generic DB error during getTrainStopById');
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.assignBestPlatformToStop(routeStopId))
                .rejects.toThrow(new ApiError(500, `Internal server error retrieving train stop.`));
            expect(platformService.findAvailablePlatform).not.toHaveBeenCalled();
        });


        it('should propagate error if platformService.findAvailablePlatform fails', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 });
            const platformServiceError = new ApiError(500, 'Error finding platform');
            platformService.findAvailablePlatform.mockRejectedValueOnce(platformServiceError);

            await expect(trainRouteService.assignBestPlatformToStop(routeStopId))
                .rejects.toThrow(platformServiceError);
        });

        it('should propagate error if the internal updateTrainStop (for platform_id) fails', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 });
            platformService.findAvailablePlatform.mockResolvedValueOnce(mockAvailablePlatform);
            
            const updateError = new ApiError(500, 'Error updating stop with platform');
            db.query.mockRejectedValueOnce(updateError);

            await expect(trainRouteService.assignBestPlatformToStop(routeStopId))
                .rejects.toThrow(updateError);

            expect(db.query).toHaveBeenCalledTimes(2);
        });
    });
});