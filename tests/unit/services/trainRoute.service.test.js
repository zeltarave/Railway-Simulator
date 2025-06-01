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
    assignTrainToPlatform: jest.fn(),
    releasePlatform: jest.fn(),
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
            stationService.getStationById.mockResolvedValue({ station_id: baseStopData.from_station_id, name: 'S0' });
            stationService.getStationById.mockResolvedValue({ station_id: baseStopData.to_station_id, name: 'S1' });
            platformService.getPlatformById.mockResolvedValue({ platform_id: 5, platform_number: '1A' });
        });

        it('should add a stop with platform_id and return it successfully', async () => {
            const stopDataWithPlatform = { ...baseStopData, platform_id: 5, notes: 'Con binario' };
            const mockReturn = { ...mockCreatedStopBase, ...stopDataWithPlatform };
            db.query.mockResolvedValueOnce({ rows: [mockReturn], rowCount: 1 });

            const result = await trainRouteService.addStopToTrainRoute(trainId, stopDataWithPlatform);

            expect(result).toEqual(mockReturn);
            expect(platformService.getPlatformById).toHaveBeenCalledWith(stopDataWithPlatform.platform_id);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO TrainRoute'),
                expect.arrayContaining([
                    stopDataWithPlatform.from_station_id,
                    stopDataWithPlatform.to_station_id,
                    stopDataWithPlatform.sequence_number,
                    stopDataWithPlatform.platform_id,
                    null,
                    stopDataWithPlatform.scheduled_departure_time,
                    stopDataWithPlatform.status,
                ])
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
            { route_stop_id: 1, train_id: trainId, from_station_id: 10, to_station_id: 20, sequence_number: 1, status: 'SCHEDULED' },
            { route_stop_id: 2, train_id: trainId, from_station_id: 20, to_station_id: 30, sequence_number: 2, status: 'SCHEDULED' },
        ];
        beforeEach(() => {
             trainService.getTrainById.mockResolvedValue({ train_id: trainId });
        });

        it('should return all route stops for a train', async () => {
            db.query.mockResolvedValueOnce({ rows: mockRouteStops, rowCount: mockRouteStops.length });
            const result = await trainRouteService.getTrainRouteByTrainId(trainId);
            expect(result).toEqual(mockRouteStops);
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
        const mockStop = { route_stop_id: routeStopId, train_id: 1, from_station_id:10, to_station_id: 20, sequence_number: 1 };

        it('should return a train route stop if found', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockStop], rowCount: 1 });
            const result = await trainRouteService.getTrainStopById(routeStopId);
            expect(result).toEqual(mockStop);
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
        const trainIdForStop = 77;
        const initialPlatformId = 5;
        const newPlatformId = 6;
        const mockCurrentRouteStop = {
            route_stop_id: routeStopId,
            train_id: trainIdForStop,
            from_station_id: 10,
            to_station_id: 20,
            platform_id: initialPlatformId,
            status: 'SCHEDULED' 
        };

        const baseUpdateData = { 
            status: 'ON_TIME',
            actual_arrival_time: '2025-01-01T10:05:00Z',
            notes: 'Updated notes'
        };

        beforeEach(() => {
            db.query.mockReset();
            platformService.assignTrainToPlatform.mockReset();
            platformService.releasePlatform.mockReset();
            platformService.getPlatformById.mockReset(); 
            stationService.getStationById.mockReset();
        });

        it('should update stop and call assignTrainToPlatform if status changes to ARRIVED', async () => {
            const updateData = { status: 'ARRIVED', platform_id: initialPlatformId, train_id: trainIdForStop };
            const currentStopStateForLogic = { ...mockCurrentRouteStop };
            const mockUpdatedStopFromDb = { ...mockCurrentRouteStop, ...updateData };
            
            db.query.mockResolvedValueOnce({ rows: [currentStopStateForLogic], rowCount: 1 }); 
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: initialPlatformId });
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStopFromDb], rowCount: 1 }); 

            await trainRouteService.updateTrainStop(routeStopId, updateData);

            expect(db.query).toHaveBeenCalledTimes(2); 
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM TrainRoute WHERE route_stop_id = $1');
            expect(db.query.mock.calls[1][0]).toContain('UPDATE TrainRoute');
            expect(platformService.assignTrainToPlatform).toHaveBeenCalledWith(initialPlatformId, trainIdForStop);
            expect(platformService.releasePlatform).not.toHaveBeenCalled();
        });

        it('should update stop and call releasePlatform if status changes to DEPARTED', async () => {
            const updateData = { status: 'DEPARTED', platform_id: initialPlatformId, train_id: trainIdForStop };
            const currentStopStateForLogic = { ...mockCurrentRouteStop };
            const mockUpdatedStopFromDb = { ...mockCurrentRouteStop, ...updateData };
            
            db.query.mockResolvedValueOnce({ rows: [currentStopStateForLogic], rowCount: 1 }); 
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: initialPlatformId }); 
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStopFromDb], rowCount: 1 });      

            await trainRouteService.updateTrainStop(routeStopId, updateData);

            expect(db.query).toHaveBeenCalledTimes(2);
            expect(platformService.releasePlatform).toHaveBeenCalledWith(initialPlatformId);
            expect(platformService.assignTrainToPlatform).not.toHaveBeenCalled();
        });

        it('should release old platform and assign new if platform_id changes and new status is ARRIVED', async () => {
            const currentStopStateForLogic = { ...mockCurrentRouteStop, status: 'ARRIVED', platform_id: initialPlatformId }; // Treno era ARRIVED sul vecchio binario
            const updateData = { platform_id: newPlatformId, status: 'ARRIVED', train_id: trainIdForStop }; // Cambia binario, status rimane ARRIVED
            const mockUpdatedStopDb = { ...currentStopStateForLogic, platform_id: newPlatformId };

            db.query.mockReset();
            db.query.mockResolvedValueOnce({ rows: [currentStopStateForLogic], rowCount: 1 });
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: newPlatformId });
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStopDb], rowCount: 1 });
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: initialPlatformId, current_train_id: trainIdForStop });


            await trainRouteService.updateTrainStop(routeStopId, updateData);
            
            expect(platformService.releasePlatform).toHaveBeenCalledWith(initialPlatformId);
            expect(platformService.assignTrainToPlatform).toHaveBeenCalledWith(newPlatformId, trainIdForStop);
        });

        it('should not call platform services if status is not ARRIVED/DEPARTED and platform_id does not change', async () => {
            const updateData = { notes: 'Some notes', platform_id: initialPlatformId, train_id: trainIdForStop };
            const currentStopStateForLogic = { ...mockCurrentRouteStop };
            const mockUpdatedStopDb = { ...mockCurrentRouteStop, ...updateData };
            
            db.query.mockReset();
            // 1. Initial getTrainStopById
            db.query.mockResolvedValueOnce({ rows: [currentStopStateForLogic], rowCount: 1 }); 
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: initialPlatformId }); // For platform_id validation
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStopDb], rowCount: 1 });

            await trainRouteService.updateTrainStop(routeStopId, updateData);

            expect(platformService.assignTrainToPlatform).not.toHaveBeenCalled();
            expect(platformService.releasePlatform).not.toHaveBeenCalled();
        });

        it('should update stop with platform_id and return it successfully', async () => {
            const updateDataWithPlatform = { ...baseUpdateData, platform_id: 7 };
            const mockUpdatedStop = { ...mockCurrentRouteStop, ...updateDataWithPlatform };

            // 1. Initial getTrainStopById
            db.query.mockResolvedValueOnce({ rows: [mockCurrentRouteStop], rowCount: 1 });
            // 2. platformService.getPlatformById for validation
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: updateDataWithPlatform.platform_id });
            // 3. UPDATE query
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStop], rowCount: 1 });

            const result = await trainRouteService.updateTrainStop(routeStopId, updateDataWithPlatform);

            expect(result).toEqual(mockUpdatedStop);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM TrainRoute WHERE route_stop_id = $1');
            expect(platformService.getPlatformById).toHaveBeenCalledWith(updateDataWithPlatform.platform_id);
            const receivedQuery = db.query.mock.calls[1][0].trim().replace(/\s+/g, ' '); // Second db.query call is UPDATE
            expect(receivedQuery).toContain('"platform_id" = $1');
            expect(receivedQuery).toContain('"actual_arrival_time" = $2');
            expect(receivedQuery).toContain('"status" = $3');
            expect(db.query.mock.calls[1][1]).toEqual(expect.arrayContaining([
                updateDataWithPlatform.platform_id,
                updateDataWithPlatform.actual_arrival_time,
                updateDataWithPlatform.status,
                updateDataWithPlatform.notes,
                routeStopId
            ]));
        });

        it('should update stop with platform_id as null successfully', async () => {
            const updateDataNullPlatform = { ...baseUpdateData, platform_id: null };
            const mockUpdatedStop = { ...mockCurrentRouteStop, ...updateDataNullPlatform };

            db.query.mockResolvedValueOnce({ rows: [mockCurrentRouteStop], rowCount: 1 }); // Initial get
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStop], rowCount: 1 }); // UPDATE query

            const result = await trainRouteService.updateTrainStop(routeStopId, updateDataNullPlatform);

            expect(result).toEqual(mockUpdatedStop);
            expect(platformService.getPlatformById).not.toHaveBeenCalled();
            const receivedQuery = db.query.mock.calls[1][0].trim().replace(/\s+/g, ' '); // Second db.query call
            expect(receivedQuery).toContain('"platform_id" = $1');
            expect(db.query.mock.calls[1][1]).toEqual(expect.arrayContaining([
                null, 
                updateDataNullPlatform.actual_arrival_time, 
                updateDataNullPlatform.status, 
                updateDataNullPlatform.notes,
                routeStopId
            ]));
        });

        it('should update from_station_id and to_station_id successfully', async () => {
            const newFromStationId = 100;
            const newToStationId = 200;
            const updateStationData = { from_station_id: newFromStationId, to_station_id: newToStationId };
            const mockUpdatedStop = { ...mockCurrentRouteStop, ...updateStationData };

            db.query.mockResolvedValueOnce({ rows: [mockCurrentRouteStop], rowCount: 1 }); // Initial get
            stationService.getStationById.mockResolvedValueOnce({ station_id: newFromStationId }); // from_station validation
            stationService.getStationById.mockResolvedValueOnce({ station_id: newToStationId });   // to_station validation
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedStop], rowCount: 1 }); // UPDATE query

            const result = await trainRouteService.updateTrainStop(routeStopId, updateStationData);

            expect(result).toEqual(mockUpdatedStop);
            expect(stationService.getStationById).toHaveBeenCalledWith(newFromStationId);
            expect(stationService.getStationById).toHaveBeenCalledWith(newToStationId);
            expect(db.query.mock.calls[1][0]).toContain('"from_station_id" = $1');
            expect(db.query.mock.calls[1][0]).toContain('"to_station_id" = $2');
            expect(db.query.mock.calls[1][1]).toEqual([newFromStationId, newToStationId, routeStopId]);
        });

        it('should throw ApiError if updating with a non-existent platform_id', async () => {
            const updateDataInvalidPlatform = { ...baseUpdateData, platform_id: 999 };
            db.query.mockResolvedValueOnce({ rows: [mockCurrentRouteStop], rowCount: 1 }); // Initial get
            platformService.getPlatformById.mockRejectedValueOnce(new ApiError(404, 'Platform not found.'));

            await expect(trainRouteService.updateTrainStop(routeStopId, updateDataInvalidPlatform))
                .rejects.toThrow(new ApiError(404, 'Platform not found.'));
            expect(platformService.getPlatformById).toHaveBeenCalledWith(999);
            expect(db.query.mock.calls.length).toBe(1); // Only the initial getTrainStopById
        });

        it('should throw ApiError 400 if no valid fields are provided for update', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockCurrentRouteStop], rowCount: 1 }); // Initial get
            await expect(trainRouteService.updateTrainStop(routeStopId, {}))
                .rejects.toThrow(new ApiError(400, 'No valid fields provided for update.'));
        });

        it('should throw ApiError 404 if train route stop is not found for update', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainRouteService.updateTrainStop(999, baseUpdateData))
                .rejects.toThrow(new ApiError(404, `Train route stop with ID 999 not found.`));
        });

        it('should throw ApiError 400 for invalid platform_id (foreign key violation) if platformService check passed but DB fails', async () => {
            const updateDataWithPlatform = { ...baseUpdateData, platform_id: 7 };
            db.query.mockResolvedValueOnce({ rows: [mockCurrentRouteStop], rowCount: 1 }); // Initial get
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: 7 }); // Platform service check passes
            const dbError = new Error('FK violation on platform_id');
            dbError.code = FOREIGN_KEY_VIOLATION_PSQL_CODE;
            dbError.constraint = 'trainroute_platform_id_fkey';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.updateTrainStop(routeStopId, updateDataWithPlatform))
                .rejects.toThrow(new ApiError(400, `Invalid platform_id: ${updateDataWithPlatform.platform_id}. Platform does not exist or is not valid.`));
        });

        it('should throw ApiError 400 for invalid status enum value', async () => {
            const invalidStatusUpdate = { status: 'INVALID_STATUS_VALUE' };
            db.query.mockResolvedValueOnce({ rows: [mockCurrentRouteStop], rowCount: 1 }); // Initial get
            const dbError = new Error('invalid input for enum train_route_status');
            dbError.code = '22P02';
            dbError.message = 'invalid input value for enum train_route_status: "INVALID_STATUS_VALUE"';
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainRouteService.updateTrainStop(routeStopId, invalidStatusUpdate))
                .rejects.toThrow(new ApiError(400, `Invalid status value provided. Allowed values are: SCHEDULED, ON_TIME, etc.`));
        });

        it('should throw ApiError 500 for other database errors during update', async () => {
            const dbError = new Error('Some other DB error during update');
            db.query.mockResolvedValueOnce({ rows: [mockCurrentRouteStop], rowCount: 1 }); // Initial get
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
            
            db.query.mockResolvedValueOnce({ rows: [mockCurrentRouteStop], rowCount: 1 }); // Initial get
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: 2 });
            db.query.mockResolvedValueOnce({ rows: [mockResult], rowCount: 1 }); // UPDATE query

            await trainRouteService.updateTrainStop(routeStopId, multiUpdateData);

            const receivedQuery = db.query.mock.calls[1][0].trim().replace(/\s+/g, ' '); // Second db.query is UPDATE
            expect(receivedQuery).toContain('"platform_id" = $1');
            expect(receivedQuery).toContain('"delay_arrival_minutes" = $2');
            expect(receivedQuery).toContain('"notes" = $3');
            expect(receivedQuery).toContain(`WHERE route_stop_id = $4`);
            expect(db.query.mock.calls[1][1]).toEqual([
                multiUpdateData.platform_id,
                multiUpdateData.delay_arrival_minutes,
                multiUpdateData.notes,
                routeStopId
            ]);
        });
    });

    describe('removeTrainStop', () => {
        const routeStopId = 1;
        const trainIdForStop = 77;
        const platformIdForStop = 5;
        const mockExistingStop = { route_stop_id: routeStopId, train_id: trainIdForStop, to_station_id: 20, platform_id: platformIdForStop, status: 'SCHEDULED' };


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
            expect(platformService.releasePlatform).not.toHaveBeenCalled();
        });

        it('should throw ApiError 404 if train route stop to delete is not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainRouteService.removeTrainStop(999))
                .rejects.toThrow(new ApiError(404, `Train route stop with ID 999 not found.`));
            expect(db.query).toHaveBeenCalledTimes(1);
        });

        it('should return false if delete operation affects no rows', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingStop], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 0 });

            const result = await trainRouteService.removeTrainStop(routeStopId);
            expect(result).toBe(false);
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 500 for DB errors during delete operation', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingStop], rowCount: 1 });
            const dbError = new Error('DB delete error');
            db.query.mockRejectedValueOnce(dbError); 

            await expect(trainRouteService.removeTrainStop(routeStopId))
                .rejects.toThrow(new ApiError(500, 'Internal server error removing train stop.'));
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 500 if getTrainStopById fails with a generic DB error', async () => {
            const dbError = new Error('Generic DB error from getTrainStopById');
            db.query.mockImplementationOnce(() => Promise.reject(dbError));

            await expect(trainRouteService.removeTrainStop(routeStopId))
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving train stop.'));
            
            expect(db.query).toHaveBeenCalledTimes(1);
        });
    });
    
        it('should call releasePlatform if stop is ARRIVED/BOARDING and has a platform when removed', async () => {
            const routeStopIdArrived = 2;
            const platformIdForStop = 5;
            const trainIdForStop = 77;
            const mockArrivedStop = { 
                route_stop_id: routeStopIdArrived, 
                train_id: trainIdForStop, 
                to_station_id: 20, 
                platform_id: platformIdForStop, 
                status: 'ARRIVED' 
            };
            // Mock getTrainStopById for removeTrainStop
            db.query.mockResolvedValueOnce({ rows: [mockArrivedStop], rowCount: 1 });
            // Mock DELETE query
            db.query.mockResolvedValueOnce({ rowCount: 1 });
            // Mock getPlatformById inside removeTrainStop's platform logic
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: platformIdForStop, current_train_id: trainIdForStop });
            // Mock releasePlatform
            platformService.releasePlatform.mockResolvedValueOnce(true);

            const result = await trainRouteService.removeTrainStop(routeStopIdArrived);

            expect(result).toBe(true);
            expect(db.query).toHaveBeenCalledTimes(2);
            expect(platformService.getPlatformById).toHaveBeenCalledWith(platformIdForStop);
            expect(platformService.releasePlatform).toHaveBeenCalledWith(platformIdForStop);
        });
    });

    describe('assignBestPlatformToStop', () => {
        const routeStopId = 1;
        const mockRouteStop = {
            route_stop_id: routeStopId,
            train_id: 10,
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
            // Reset mocks for each test in this describe block
            db.query.mockReset();
            platformService.findAvailablePlatform.mockReset();
            platformService.getPlatformById.mockReset();
            platformService.assignTrainToPlatform.mockReset();
            jest.spyOn(console, 'warn').mockImplementation(() => {});
            jest.spyOn(console, 'error').mockImplementation(() => {});
            jest.spyOn(console, 'log').mockImplementation(() => {});
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('should assign an available platform, update TrainRoute, and call platformService.assignTrainToPlatform', async () => {
            // 1. getTrainStopById in assignBestPlatformToStop
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 });
            // 2. platformService.findAvailablePlatform
            platformService.findAvailablePlatform.mockResolvedValueOnce(mockAvailablePlatform);
            
            // Mocks for the internal updateTrainStop call:
            // 2a. getTrainStopById inside updateTrainStop
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 }); 
            // 2b. platformService.getPlatformById for new platform_id validation inside updateTrainStop
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: mockAvailablePlatform.platform_id });
            // 2c. UPDATE TrainRoute query inside updateTrainStop
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedRouteStopWithPlatform], rowCount: 1 });

            // 3. platformService.assignTrainToPlatform called by assignBestPlatformToStop
            platformService.assignTrainToPlatform.mockResolvedValueOnce({ ...mockAvailablePlatform, status: 'OCCUPIED', current_train_id: mockRouteStop.train_id });

            const result = await trainRouteService.assignBestPlatformToStop(routeStopId);

            expect(result).toEqual(mockUpdatedRouteStopWithPlatform);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM TrainRoute WHERE route_stop_id = $1'); // Initial get
            expect(platformService.findAvailablePlatform).toHaveBeenCalledWith(mockRouteStop.to_station_id);
            
            // Check calls for internal updateTrainStop
            expect(db.query.mock.calls[1][0]).toBe('SELECT * FROM TrainRoute WHERE route_stop_id = $1'); // get inside update
            expect(platformService.getPlatformById).toHaveBeenCalledWith(mockAvailablePlatform.platform_id); // validation inside update
            expect(db.query.mock.calls[2][0]).toContain('UPDATE TrainRoute SET "platform_id" = $1 WHERE route_stop_id = $2'); // update query
            expect(db.query.mock.calls[2][1]).toEqual([mockAvailablePlatform.platform_id, routeStopId]);
            
            // Check the explicit assignTrainToPlatform call
            expect(platformService.assignTrainToPlatform).toHaveBeenCalledWith(mockAvailablePlatform.platform_id, mockRouteStop.train_id);
            expect(db.query).toHaveBeenCalledTimes(3);
        });

        it('should throw ApiError 409 and log a warning if no platform is available', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 }); // Initial getTrainStopById
            platformService.findAvailablePlatform.mockResolvedValueOnce(null); // No platform found

            const expectedErrorMessage = `No available platform at station ${mockRouteStop.to_station_id} for route stop ${routeStopId}.`;
            await expect(trainRouteService.assignBestPlatformToStop(routeStopId))
                .rejects.toThrow(new ApiError(409, expectedErrorMessage));

            expect(platformService.findAvailablePlatform).toHaveBeenCalledWith(mockRouteStop.to_station_id);
            expect(console.warn).toHaveBeenCalledWith(
                `Nessun binario disponibile trovato per la fermata ${routeStopId} alla stazione ${mockRouteStop.to_station_id}. platform_id non aggiornato.`
            );
            expect(db.query.mock.calls.length).toBe(1); // Only the initial getTrainStopById
            expect(platformService.assignTrainToPlatform).not.toHaveBeenCalled();
        });

        it('should throw ApiError 500 if to_station_id is undefined on the route stop', async () => {
            const stopWithoutToStation = { ...mockRouteStop, to_station_id: undefined };
            db.query.mockResolvedValueOnce({ rows: [stopWithoutToStation], rowCount: 1 });

            await expect(trainRouteService.assignBestPlatformToStop(routeStopId))
                .rejects.toThrow(new ApiError(500, `Station ID (to_station_id) for route stop ${routeStopId} is undefined.`));
            expect(console.error).toHaveBeenCalledWith(expect.stringContaining(`to_station_id non definito`), expect.anything());
        });

        it('should throw ApiError if initial getTrainStopById fails (e.g., stop not found)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }); // getTrainStopById fails

            await expect(trainRouteService.assignBestPlatformToStop(999))
                .rejects.toThrow(new ApiError(404, `Train route stop with ID 999 not found.`));
            expect(platformService.findAvailablePlatform).not.toHaveBeenCalled();
        });

        it('should propagate error if platformService.findAvailablePlatform fails', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 }); // Initial getTrainStopById
            const platformServiceError = new ApiError(500, 'Error finding platform');
            platformService.findAvailablePlatform.mockRejectedValueOnce(platformServiceError);

            await expect(trainRouteService.assignBestPlatformToStop(routeStopId))
                .rejects.toThrow(platformServiceError);
        });

        it('should propagate error if the internal updateTrainStop (for platform_id) fails during its DB update', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 }); // Initial getTrainStopById
            platformService.findAvailablePlatform.mockResolvedValueOnce(mockAvailablePlatform); // findAvailablePlatform succeeds
            
            // Mocks for internal updateTrainStop up to the failing point
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 }); // getTrainStopById inside updateTrainStop
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: mockAvailablePlatform.platform_id }); // validation inside updateTrainStop
            
            const updateError = new ApiError(500, 'Error updating stop with platform');
            db.query.mockRejectedValueOnce(updateError); // UPDATE query inside updateTrainStop fails

            await expect(trainRouteService.assignBestPlatformToStop(routeStopId))
                .rejects.toThrow(updateError);

            expect(db.query).toHaveBeenCalledTimes(3); // Initial get, get in update, failed update
            expect(platformService.assignTrainToPlatform).not.toHaveBeenCalled(); // Should not be reached
        });

         it('should propagate error if the final platformService.assignTrainToPlatform fails', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 });
            platformService.findAvailablePlatform.mockResolvedValueOnce(mockAvailablePlatform);
            db.query.mockResolvedValueOnce({ rows: [mockRouteStop], rowCount: 1 }); 
            platformService.getPlatformById.mockResolvedValueOnce({ platform_id: mockAvailablePlatform.platform_id });
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedRouteStopWithPlatform], rowCount: 1 });

            const assignError = new ApiError(409, 'Platform already occupied by assignTrainToPlatform');
            platformService.assignTrainToPlatform.mockRejectedValueOnce(assignError);

            await expect(trainRouteService.assignBestPlatformToStop(routeStopId))
                .rejects.toThrow(assignError);
            
            expect(platformService.assignTrainToPlatform).toHaveBeenCalledWith(mockAvailablePlatform.platform_id, mockRouteStop.train_id);
        });
});