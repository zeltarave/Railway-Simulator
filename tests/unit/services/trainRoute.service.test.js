const trainRouteService = require('../../../src/services/trainRoute.service');
const db = require('../../../src/config/db.config');
const trainService = require('../../../src/services/train.service');
const stationService = require('../../../src/services/station.service');
const ApiError = require('../../../src/utils/ApiError');

jest.mock('../../../src/config/db.config', () => ({
    query: jest.fn(),
}));

jest.mock('../../../src/services/train.service', () => ({
    getTrainById: jest.fn(),
}));

jest.mock('../../../src/services/station.service', () => ({
    getStationById: jest.fn(),
}));

// const platformService = require('../../../src/services/platform.service');
// jest.mock('../../../src/services/platform.service', () => ({
//     getPlatformById: jest.fn(),
// }));

describe('TrainRoute Service - Unit Tests', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('addStopToTrainRoute', () => {
        const trainId = 1;
        const stopData = {
            station_id: 10,
            sequence_number: 1,
            platform_id: 5,
            scheduled_arrival_time: null,
            scheduled_departure_time: '2025-01-01T10:00:00Z',
            status: 'SCHEDULED',
            notes: 'Prima fermata',
        };
        const mockCreatedStop = { route_stop_id: 1, train_id: trainId, ...stopData };

        it('should add a stop and return it successfully', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId, train_number: 'T1' });
            stationService.getStationById.mockResolvedValueOnce({ station_id: stopData.station_id, name: 'S1' });
            // platformService.getPlatformById.mockResolvedValueOnce({ platform_id: stopData.platform_id });
            db.query.mockResolvedValueOnce({ rows: [mockCreatedStop], rowCount: 1 });

            const result = await trainRouteService.addStopToTrainRoute(trainId, stopData);

            expect(result).toEqual(mockCreatedStop);
            expect(trainService.getTrainById).toHaveBeenCalledWith(trainId);
            expect(stationService.getStationById).toHaveBeenCalledWith(stopData.station_id);
            // expect(platformService.getPlatformById).toHaveBeenCalledWith(stopData.platform_id);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO TrainRoute'),
                [
                    trainId, stopData.station_id, stopData.sequence_number, stopData.platform_id,
                    stopData.scheduled_arrival_time, stopData.scheduled_departure_time, stopData.status, stopData.notes
                ]
            );
        });

        it('should throw ApiError if train does not exist', async () => {
            trainService.getTrainById.mockRejectedValueOnce(new ApiError(404, 'Train not found.'));

            await expect(trainRouteService.addStopToTrainRoute(trainId, stopData))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
            expect(stationService.getStationById).not.toHaveBeenCalled();
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError if station does not exist', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            stationService.getStationById.mockRejectedValueOnce(new ApiError(404, 'Station not found.'));

            await expect(trainRouteService.addStopToTrainRoute(trainId, stopData))
                .rejects.toThrow(new ApiError(404, 'Station not found.'));
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError 409 for unique constraint violation (sequence_number)', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            stationService.getStationById.mockResolvedValueOnce({ station_id: stopData.station_id });
            const dbError = new Error('duplicate key value violates unique constraint "trainroute_train_id_sequence_number_key"');
            dbError.code = '23505';
            dbError.constraint = 'trainroute_train_id_sequence_number_key';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.addStopToTrainRoute(trainId, stopData))
                .rejects.toThrow(new ApiError(409, `Train route stop with train ID ${trainId} and sequence number ${stopData.sequence_number} already exists.`));
        });

        it('should throw ApiError 409 for unique constraint violation (train_id, station_id)', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            stationService.getStationById.mockResolvedValueOnce({ station_id: stopData.station_id });
            const dbError = new Error('duplicate key value violates unique constraint "trainroute_train_id_station_id_key"');
            dbError.code = '23505';
            dbError.constraint = 'trainroute_train_id_station_id_key';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.addStopToTrainRoute(trainId, stopData))
                .rejects.toThrow(new ApiError(409, `Train ${trainId} already has a stop at station ID ${stopData.station_id}. If multiple stops are needed, sequence numbers must differ.`));
        });


        it('should throw ApiError 400 for foreign key violation (e.g., platform_id)', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            stationService.getStationById.mockResolvedValueOnce({ station_id: stopData.station_id });
            const dbError = new Error('insert or update on table "trainroute" violates foreign key constraint "trainroute_platform_id_fkey"');
            dbError.code = '23503';
            dbError.constraint = 'trainroute_platform_id_fkey';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.addStopToTrainRoute(trainId, { ...stopData, platform_id: 999 }))
                .rejects.toThrow(new ApiError(400, `Invalid platform_id: 999. Platform does not exist.`));
        });

        it('should throw ApiError 500 for other database errors during insert', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            stationService.getStationById.mockResolvedValueOnce({ station_id: stopData.station_id });
            const dbError = new Error('Some other DB error');
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.addStopToTrainRoute(trainId, stopData))
                .rejects.toThrow(new ApiError(500, 'Internal server error adding stop to train route.'));
        });
    });

    describe('getTrainRouteByTrainId', () => {
        const trainId = 1;
        const mockRouteStops = [
            { route_stop_id: 1, train_id: trainId, station_id: 10, sequence_number: 1, status: 'SCHEDULED' },
            { route_stop_id: 2, train_id: trainId, station_id: 20, sequence_number: 2, status: 'SCHEDULED' },
        ];

        it('should return all route stops for a train, sorted by sequence_number by default', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            db.query.mockResolvedValueOnce({ rows: mockRouteStops, rowCount: mockRouteStops.length });

            const result = await trainRouteService.getTrainRouteByTrainId(trainId);

            expect(result).toEqual(mockRouteStops);
            expect(trainService.getTrainById).toHaveBeenCalledWith(trainId);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining(`WHERE train_id = $1 ORDER BY sequence_number ASC`),
                [trainId]
            );
        });

        it('should return an empty array if train exists but has no route stops', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            const result = await trainRouteService.getTrainRouteByTrainId(trainId);

            expect(result).toEqual([]);
        });

        it('should throw ApiError 404 if train does not exist', async () => {
            trainService.getTrainById.mockRejectedValueOnce(new ApiError(404, 'Train not found.'));

            await expect(trainRouteService.getTrainRouteByTrainId(999))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should use provided sortBy and order options', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const options = { sortBy: 'status', order: 'DESC' };

            await trainRouteService.getTrainRouteByTrainId(trainId, options);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining(`ORDER BY ${options.sortBy} ${options.order}`),
                [trainId]
            );
        });

        it('should throw ApiError 500 for database errors', async () => {
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            const dbError = new Error('DB query failed');
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.getTrainRouteByTrainId(trainId))
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving train route.'));
        });
    });

    describe('updateTrainStop', () => {
        const routeStopId = 1;
        const updateData = { status: 'ARRIVED', actual_arrival_time: '2025-01-01T10:05:00Z' };
        const mockUpdatedStop = { route_stop_id: routeStopId, train_id: 1, station_id: 10, ...updateData };

        it('should update and return the train stop successfully', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStop], rowCount: 1 });

            const result = await trainRouteService.updateTrainStop(routeStopId, updateData);

            expect(result).toEqual(mockUpdatedStop);
            const expectedQuery = `UPDATE TrainRoute SET "actual_arrival_time" = $1, "status" = $2 WHERE route_stop_id = $3 RETURNING *;`;
            
            const receivedQuery = db.query.mock.calls[0][0].trim().replace(/\s+/g, ' ');
            const normalizedExpectedQuery = expectedQuery.trim().replace(/\s+/g, ' ');
            expect(receivedQuery).toBe(normalizedExpectedQuery);
            expect(db.query.mock.calls[0][1]).toEqual([
                updateData.actual_arrival_time,
                updateData.status,
                routeStopId]);
        });

        it('should throw ApiError 400 if no valid fields are provided for update', async () => {
            await expect(trainRouteService.updateTrainStop(routeStopId, {}))
                .rejects.toThrow(new ApiError(400, 'No valid fields provided for update.'));
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError 404 if train route stop is not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainRouteService.updateTrainStop(999, updateData))
                .rejects.toThrow(new ApiError(404, `Train route stop with ID 999 not found.`));
        });

        it('should throw ApiError 400 for invalid platform_id (foreign key violation)', async () => {
            const invalidPlatformUpdate = { platform_id: 9999 };
            const dbError = new Error('FK violation on platform_id');
            dbError.code = '23503';
            dbError.constraint = 'trainroute_platform_id_fkey';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.updateTrainStop(routeStopId, invalidPlatformUpdate))
                .rejects.toThrow(new ApiError(400, `Invalid platform_id: ${invalidPlatformUpdate.platform_id}. Platform does not exist.`));
        });

        it('should throw ApiError 400 for invalid status enum value', async () => {
            const invalidStatusUpdate = { status: 'INVALID_STATUS_VALUE' };
            const dbError = new Error('invalid input for enum train_route_status');
            dbError.code = '22P02'; // Codice errore PostgreSQL per input non valido per tipo
            dbError.message = 'invalid input value for enum train_route_status: "INVALID_STATUS_VALUE"';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.updateTrainStop(routeStopId, invalidStatusUpdate))
                .rejects.toThrow(new ApiError(400, `Invalid status value provided. Allowed values are: SCHEDULED, ON_TIME, etc.`));
        });

        it('should throw ApiError 500 for other database errors during update', async () => {
            const dbError = new Error('Some other DB error during update');
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.updateTrainStop(routeStopId, updateData))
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

        it('should return true if train route stop is found and deleted successfully', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingStop], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 1 });

            const result = await trainRouteService.removeTrainStop(routeStopId);

            expect(result).toBe(true);
            expect(db.query).toHaveBeenCalledTimes(2);

            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM TrainRoute WHERE route_stop_id = $1');
            expect(db.query.mock.calls[0][1]).toEqual([routeStopId]);

            expect(db.query.mock.calls[1][0]).toBe('DELETE FROM TrainRoute WHERE route_stop_id = $1');
            expect(db.query.mock.calls[1][1]).toEqual([routeStopId]);
        });

        it('should throw ApiError 404 if train route stop to delete is not found (from getTrainStopById)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainRouteService.removeTrainStop(999))
                .rejects.toThrow(new ApiError(404, `Train route stop with ID 999 not found.`));
            
            expect(db.query).toHaveBeenCalledTimes(1);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM TrainRoute WHERE route_stop_id = $1');
        });

        it('should return false if delete operation affects no rows (e.g., race condition after getTrainStopById)', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingStop], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 0 });

            const result = await trainRouteService.removeTrainStop(routeStopId);
            expect(result).toBe(false);
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 500 for DB errors during delete operation', async () => {
            const dbError = new Error('DB error during delete');

            db.query.mockResolvedValueOnce({ rows: [mockExistingStop], rowCount: 1 });
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.removeTrainStop(routeStopId))
                .rejects.toThrow(new ApiError(500, 'Internal server error removing train stop.'));
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should propagate generic DB error from getTrainStopById if it occurs before delete attempt', async () => {
            const dbError = new Error('Generic DB error from getTrainStopById');
            db.query.mockRejectedValueOnce(dbError);
        
            await expect(trainRouteService.removeTrainStop(routeStopId))
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving train stop.'));
        
            expect(db.query).toHaveBeenCalledTimes(1);
        });
    });
});
