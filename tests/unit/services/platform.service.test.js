// tests/unit/services/platform.service.js
const platformService = require('../../../src/services/platform.service');
const db = require('../../../src/config/db.config');
const stationService = require('../../../src/services/station.service');
const trainService = require('../../../src/services/train.service');
const ApiError = require('../../../src/utils/ApiError');

const ALLOWED_PLATFORM_STATUSES = ['AVAILABLE', 'OCCUPIED', 'MAINTENANCE', 'UNAVAILABLE', 'RESERVED'];

// Mock delle dipendenze
jest.mock('../../../src/config/db.config', () => ({
    query: jest.fn(),
}));

jest.mock('../../../src/services/station.service', () => ({
    getStationById: jest.fn(),
}));

jest.mock('../../../src/services/train.service', () => ({
    getTrainById: jest.fn(),
}));

describe('Platform Service - Unit Tests', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('createPlatform', () => {
        const stationId = 1;
        const platformData = { station_id: stationId, platform_number: '1A', status: 'AVAILABLE' };
        const mockCreatedPlatform = { platform_id: 1, ...platformData };

        beforeEach(() => {
            stationService.getStationById.mockResolvedValue({ station_id: stationId, name: 'Test Station' });
        });

        it('should create and return a new platform', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockCreatedPlatform], rowCount: 1 });

            const result = await platformService.createPlatform(platformData);

            expect(result).toEqual(mockCreatedPlatform);
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO Platform'),
                [stationId, platformData.platform_number, platformData.status.toUpperCase()]
            );
        });

        it('should default status to AVAILABLE if not provided', async () => {
            const dataWithoutStatus = { station_id: stationId, platform_number: '1B' };
            const expectedPlatform = { platform_id: 2, ...dataWithoutStatus, status: 'AVAILABLE' };
            db.query.mockResolvedValueOnce({ rows: [expectedPlatform], rowCount: 1 });

            await platformService.createPlatform(dataWithoutStatus);

            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO Platform'),
                [stationId, dataWithoutStatus.platform_number, 'AVAILABLE'] // Verifica lo status di default
            );
        });

        it('should throw ApiError 400 for invalid status value', async () => {
            const invalidData = { ...platformData, status: 'INVALID_STATUS' };
            await expect(platformService.createPlatform(invalidData))
                .rejects.toThrow(new ApiError(400, `Invalid platform status: INVALID_STATUS. Allowed statuses are: ${ALLOWED_PLATFORM_STATUSES.join(', ')}`));
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId); // Verifica che la stazione sia stata controllata
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError if station does not exist', async () => {
            stationService.getStationById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Station not found.'));
            await expect(platformService.createPlatform(platformData))
                .rejects.toThrow(new ApiError(404, 'Station not found.'));
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError 409 for unique constraint violation (platform_number)', async () => {
            const dbError = new Error('duplicate key value violates unique constraint "platform_station_id_platform_number_key"');
            dbError.code = '23505';
            dbError.constraint = 'platform_station_id_platform_number_key';
            db.query.mockRejectedValueOnce(dbError);

            await expect(platformService.createPlatform(platformData))
                .rejects.toThrow(new ApiError(409, `Platform number "${platformData.platform_number}" already exists for station ID ${stationId}.`));
        });

        it('should throw ApiError 500 for other database errors', async () => {
            const dbError = new Error('Some other DB error');
            db.query.mockRejectedValueOnce(dbError);

            await expect(platformService.createPlatform(platformData))
                .rejects.toThrow(new ApiError(500, 'Internal server error creating platform.'));
        });
    });

    describe('getPlatformById', () => {
        const platformId = 1;
        const mockPlatform = { platform_id: platformId, station_id: 1, platform_number: 'P1', status: 'AVAILABLE' };

        it('should return a platform if found', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockPlatform], rowCount: 1 });
            const result = await platformService.getPlatformById(platformId);
            expect(result).toEqual(mockPlatform);
            expect(db.query).toHaveBeenCalledWith('SELECT * FROM Platform WHERE platform_id = $1', [platformId]);
        });

        it('should throw ApiError 404 if platform not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(platformService.getPlatformById(999))
                .rejects.toThrow(new ApiError(404, `Platform with ID 999 not found.`));
        });

        it('should throw ApiError 500 for other database errors', async () => {
            const dbError = new Error('DB query failed');
            db.query.mockRejectedValueOnce(dbError);
            await expect(platformService.getPlatformById(platformId))
                .rejects.toThrow(new ApiError(500, `Internal server error retrieving platform ${platformId}.`));
        });
    });

    describe('getPlatformsByStationId', () => {
        const stationId = 1;
        const mockPlatforms = [
            { platform_id: 1, station_id: stationId, platform_number: '1', status: 'AVAILABLE' },
            { platform_id: 2, station_id: stationId, platform_number: '2', status: 'OCCUPIED' },
        ];

        beforeEach(() => {
            stationService.getStationById.mockResolvedValue({ station_id: stationId, name: 'Test Station' });
        });

        it('should return platforms for a station with default sorting and pagination', async () => {
            db.query
                .mockResolvedValueOnce({ rows: mockPlatforms, rowCount: 2 }) // Per la lista
                .mockResolvedValueOnce({ rows: [{ count: '2' }], rowCount: 1 }); // Per il conteggio

            const result = await platformService.getPlatformsByStationId(stationId);
            expect(result.platforms).toEqual(mockPlatforms);
            expect(result.totalPlatforms).toBe(2);
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
            expect(db.query.mock.calls[0][0]).toContain(`WHERE station_id = $1 ORDER BY platform_number ASC`);
            expect(db.query.mock.calls[0][1]).toEqual([stationId, 10, 0]); // stationId, limit, offset
            expect(db.query.mock.calls[1][0]).toBe('SELECT COUNT(*) FROM Platform WHERE station_id = $1');
        });

        it('should throw ApiError if station does not exist', async () => {
            stationService.getStationById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Station not found.'));
            await expect(platformService.getPlatformsByStationId(999))
                .rejects.toThrow(new ApiError(404, 'Station not found.'));
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError 500 if list query fails', async () => {
            db.query.mockRejectedValueOnce(new Error('DB list query failed')); // Fallisce la prima query (lista)
            await expect(platformService.getPlatformsByStationId(stationId))
                .rejects.toThrow(new ApiError(500, `Internal server error retrieving platforms for station ${stationId}.`));
        });

        it('should throw ApiError 500 if count query fails', async () => {
            db.query
                .mockResolvedValueOnce({ rows: [], rowCount: 0 }) // Lista ha successo
                .mockRejectedValueOnce(new Error('DB count query failed')); // Conteggio fallisce
            await expect(platformService.getPlatformsByStationId(stationId))
                .rejects.toThrow(new ApiError(500, `Internal server error retrieving platforms for station ${stationId}.`));
        });
    });

    describe('updatePlatform', () => {
        const platformId = 1;
        const existingPlatform = { platform_id: platformId, station_id: 1, platform_number: 'OldNum', status: 'AVAILABLE', current_train_id: null };
        const updateData = { platform_number: 'NewNum', status: 'OCCUPIED', current_train_id: 101 };
        const mockUpdatedPlatform = { ...existingPlatform, ...updateData, status: 'OCCUPIED' }; // Ensure status is uppercase for comparison

        beforeEach(() => {
            // No longer mocking platformService.getPlatformById.mockImplementation here
            // Instead, individual tests will mock db.query for the internal getPlatformById call.
            trainService.getTrainById.mockResolvedValue({ train_id: updateData.current_train_id }); // Default mock for train check
        });

        it('should update and return the platform', async () => {
            // 1. Mock db.query for the internal getPlatformById call
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 });
            // 2. Mock db.query for the UPDATE operation
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedPlatform], rowCount: 1 });
            // 3. Mock trainService.getTrainById if current_train_id is being updated to a non-null value
            trainService.getTrainById.mockResolvedValueOnce({ train_id: updateData.current_train_id });


            const result = await platformService.updatePlatform(platformId, updateData);

            expect(result).toEqual(mockUpdatedPlatform);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1'); // From internal getPlatformById
            expect(db.query.mock.calls[0][1]).toEqual([platformId]);
            expect(trainService.getTrainById).toHaveBeenCalledWith(updateData.current_train_id);
            expect(db.query.mock.calls[1][0]).toContain('UPDATE Platform SET'); // From updatePlatform itself
            expect(db.query.mock.calls[1][1]).toEqual([updateData.platform_number, updateData.status.toUpperCase(), updateData.current_train_id, platformId]);
        });
        
        it('should correctly update status to uppercase', async () => {
            const statusUpdate = { status: 'maintenance' }; // minuscolo
            const expectedUpdated = { ...existingPlatform, status: 'MAINTENANCE' };
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 }); // For getPlatformById
            db.query.mockResolvedValueOnce({ rows: [expectedUpdated], rowCount: 1 }); // For UPDATE

            const result = await platformService.updatePlatform(platformId, statusUpdate);
            expect(result.status).toBe('MAINTENANCE');
            // Check the values passed to the UPDATE query
            // Order of values depends on how updatePlatform builds the SET clause and values array
            // For { status: 'maintenance' }, only status is updated.
            // The values array for the UPDATE query will be [ 'MAINTENANCE', platformId ]
            // The SET clause will be "status" = $1
            expect(db.query.mock.calls[1][1]).toEqual(['MAINTENANCE', platformId]);
        });

        it('should allow current_train_id to be set to null', async () => {
            const updateToNullTrain = { current_train_id: null, status: 'AVAILABLE' };
            const expectedPlatform = { ...existingPlatform, ...updateToNullTrain };
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 }); // For getPlatformById
            db.query.mockResolvedValueOnce({ rows: [expectedPlatform], rowCount: 1 }); // For UPDATE

            const result = await platformService.updatePlatform(platformId, updateToNullTrain);
            expect(result.current_train_id).toBeNull();
            expect(trainService.getTrainById).not.toHaveBeenCalled(); // Not called when setting train_id to null
             // For { current_train_id: null, status: 'AVAILABLE' }
            // Order in SET: status, current_train_id (depends on allowedUpdates and object iteration)
            // Values: ['AVAILABLE', null, platformId]
            expect(db.query.mock.calls[1][1]).toEqual(['AVAILABLE', null, platformId]);
        });


        it('should throw ApiError 404 if platform to update is not found', async () => {
            // Mock db.query for the internal getPlatformById to find nothing
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(platformService.updatePlatform(999, updateData))
                .rejects.toThrow(new ApiError(404, `Platform with ID 999 not found.`));
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1'); // Check getPlatformById was called
        });

        it('should throw ApiError 400 for invalid status value', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 }); // getPlatformById succeeds
            const invalidStatusUpdate = { status: 'INVALID' };
            await expect(platformService.updatePlatform(platformId, invalidStatusUpdate))
                .rejects.toThrow(new ApiError(400, `Invalid platform status: INVALID. Allowed statuses are: ${ALLOWED_PLATFORM_STATUSES.join(', ')}`));
        });

        it('should throw ApiError 400 if no valid fields are provided', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 }); // getPlatformById succeeds
            await expect(platformService.updatePlatform(platformId, {}))
                .rejects.toThrow(new ApiError(400, 'No valid fields provided for update.'));
        });

        it('should throw ApiError 404 if updating with non-existent train_id', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 }); // getPlatformById succeeds
            trainService.getTrainById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Train not found.'));
            const updateWithInvalidTrain = { current_train_id: 999 };
            await expect(platformService.updatePlatform(platformId, updateWithInvalidTrain))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
        });

        it('should throw ApiError 409 for unique constraint violation on platform_number', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 }); // getPlatformById succeeds
            const dbError = new Error('duplicate key');
            dbError.code = '23505';
            dbError.constraint = 'platform_station_id_platform_number_key';
            db.query.mockRejectedValueOnce(dbError); // This is for the UPDATE query
            const conflictingUpdate = { platform_number: 'ConflictNum' };

            await expect(platformService.updatePlatform(platformId, conflictingUpdate))
                .rejects.toThrow(new ApiError(409, `Platform number "${conflictingUpdate.platform_number}" already exists for station ID ${existingPlatform.station_id}.`));
        });

        it('should throw ApiError 500 for other DB errors during UPDATE', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 }); // getPlatformById succeeds
            db.query.mockRejectedValueOnce(new Error('Other DB error for UPDATE')); // For the UPDATE query
            await expect(platformService.updatePlatform(platformId, updateData))
                .rejects.toThrow(new ApiError(500, 'Internal server error updating platform.'));
        });
    });

    describe('deletePlatform', () => {
        const platformId = 1;

        it('should return true if platform is deleted successfully', async () => {
            // 1. Mock db.query for the internal getPlatformById call
            db.query.mockResolvedValueOnce({ rows: [{ platform_id: platformId }], rowCount: 1 });
            // 2. Mock db.query for the DELETE operation
            db.query.mockResolvedValueOnce({ rowCount: 1 });

            const result = await platformService.deletePlatform(platformId);
            expect(result).toBe(true);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1');
            expect(db.query.mock.calls[1][0]).toBe('DELETE FROM Platform WHERE platform_id = $1');
            expect(db.query.mock.calls[1][1]).toEqual([platformId]);
        });

        it('should throw ApiError 404 if platform to delete is not found', async () => {
            // Mock db.query for the internal getPlatformById to find nothing
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(platformService.deletePlatform(999))
                .rejects.toThrow(new ApiError(404, `Platform with ID 999 not found.`));
        });

        it('should return false if delete affects no rows (e.g. race condition)', async () => {
            db.query.mockResolvedValueOnce({ rows: [{ platform_id: platformId }], rowCount: 1 }); // getPlatformById succeeds
            db.query.mockResolvedValueOnce({ rowCount: 0 }); // DELETE affects 0 rows

            const result = await platformService.deletePlatform(platformId);
            expect(result).toBe(false);
        });

        it('should throw ApiError 500 for DB errors during delete', async () => {
            db.query.mockResolvedValueOnce({ rows: [{ platform_id: platformId }], rowCount: 1 }); // getPlatformById succeeds
            db.query.mockRejectedValueOnce(new Error('DB delete error')); // DELETE query fails

            await expect(platformService.deletePlatform(platformId))
                .rejects.toThrow(new ApiError(500, 'Internal server error deleting platform.'));
        });
    });

    describe('assignTrainToPlatform', () => {
        const platformId = 1;
        const trainId = 101;
        const availablePlatform = { platform_id: platformId, station_id: 1, platform_number: '1', status: 'AVAILABLE', current_train_id: null };
        const occupiedPlatformByOther = { ...availablePlatform, status: 'OCCUPIED', current_train_id: 100 };
        const maintenancePlatform = { ...availablePlatform, status: 'MAINTENANCE' };
        const mockUpdatedPlatformAfterAssign = { ...availablePlatform, status: 'OCCUPIED', current_train_id: trainId };

        beforeEach(() => {
            trainService.getTrainById.mockResolvedValue({ train_id: trainId }); // Assume train always exists for these tests
        });
        
        it('should assign train to an available platform and return updated platform', async () => {
            // 1. Mock for getPlatformById in assignTrainToPlatform
            db.query.mockResolvedValueOnce({ rows: [availablePlatform], rowCount: 1 });
            // 2. Mock for getTrainById in assignTrainToPlatform (done in beforeEach)
            // 3. Mock for internal getPlatformById within updatePlatform
            db.query.mockResolvedValueOnce({ rows: [availablePlatform], rowCount: 1 });
            // 4. Mock for trainService.getTrainById within updatePlatform (if current_train_id is set)
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            // 5. Mock for the UPDATE query within updatePlatform
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedPlatformAfterAssign], rowCount: 1 });

            const result = await platformService.assignTrainToPlatform(platformId, trainId);

            expect(result).toEqual(mockUpdatedPlatformAfterAssign);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1'); // First getPlatformById
            expect(trainService.getTrainById).toHaveBeenCalledWith(trainId); // Check train existence
            // updatePlatform calls getPlatformById again
            expect(db.query.mock.calls[1][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1'); // Second getPlatformById (from updatePlatform)
            // updatePlatform calls trainService.getTrainById again
            expect(trainService.getTrainById).toHaveBeenCalledTimes(2);
            expect(db.query.mock.calls[2][0]).toContain('UPDATE Platform SET'); // The actual UPDATE
        });

        it('should throw ApiError 409 if platform is not AVAILABLE', async () => {
            db.query.mockResolvedValueOnce({ rows: [maintenancePlatform], rowCount: 1 }); // getPlatformById returns non-available

            await expect(platformService.assignTrainToPlatform(platformId, trainId))
                .rejects.toThrow(new ApiError(409, `Platform ${maintenancePlatform.platform_number} (ID: ${platformId}) is not available. Current status: ${maintenancePlatform.status}.`));
        });

        it('should throw ApiError 409 if platform is already OCCUPIED', async () => {
            db.query.mockResolvedValueOnce({ rows: [occupiedPlatformByOther], rowCount: 1 }); // getPlatformById returns occupied

            await expect(platformService.assignTrainToPlatform(platformId, trainId))
                .rejects.toThrow(new ApiError(409, `Platform ${occupiedPlatformByOther.platform_number} (ID: ${platformId}) is already occupied by train ID ${occupiedPlatformByOther.current_train_id}.`));
        });

        it('should throw ApiError 404 if platform does not exist for assignment', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }); // getPlatformById finds nothing
            await expect(platformService.assignTrainToPlatform(999, trainId))
                .rejects.toThrow(new ApiError(404, `Platform with ID 999 not found.`));
        });

        it('should throw ApiError 404 if train does not exist for assignment', async () => {
            db.query.mockResolvedValueOnce({ rows: [availablePlatform], rowCount: 1 }); // Platform is fine
            trainService.getTrainById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Train not found.')); // Train not found
            await expect(platformService.assignTrainToPlatform(platformId, 999))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
        });
    });

    describe('releasePlatform', () => {
        const platformId = 1;
        const occupiedPlatform = { platform_id: platformId, station_id: 1, platform_number: '1', status: 'OCCUPIED', current_train_id: 101 };
        const expectedReleasedPlatform = { ...occupiedPlatform, status: 'AVAILABLE', current_train_id: null };

        it('should release an occupied platform and return updated platform', async () => {
            // 1. Mock for getPlatformById in releasePlatform
            db.query.mockResolvedValueOnce({ rows: [occupiedPlatform], rowCount: 1 });
            // 2. Mock for internal getPlatformById within updatePlatform
            db.query.mockResolvedValueOnce({ rows: [occupiedPlatform], rowCount: 1 });
            // 3. Mock for the UPDATE query within updatePlatform
            db.query.mockResolvedValueOnce({ rows: [expectedReleasedPlatform], rowCount: 1 });
            // trainService.getTrainById should NOT be called when setting current_train_id to null

            const result = await platformService.releasePlatform(platformId);

            expect(result).toEqual(expectedReleasedPlatform);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1'); // First getPlatformById
            expect(db.query.mock.calls[1][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1'); // Second getPlatformById (from updatePlatform)
            expect(db.query.mock.calls[2][0]).toContain('UPDATE Platform SET'); // The actual UPDATE
            expect(trainService.getTrainById).not.toHaveBeenCalled();
        });

        it('should still set to AVAILABLE if platform was already available', async () => {
            const alreadyAvailablePlatform = { ...occupiedPlatform, status: 'AVAILABLE', current_train_id: null };
            db.query.mockResolvedValueOnce({ rows: [alreadyAvailablePlatform], rowCount: 1 }); // For first getPlatformById
            db.query.mockResolvedValueOnce({ rows: [alreadyAvailablePlatform], rowCount: 1 }); // For second getPlatformById
            db.query.mockResolvedValueOnce({ rows: [alreadyAvailablePlatform], rowCount: 1 }); // For UPDATE

            const result = await platformService.releasePlatform(platformId);
            expect(result.status).toBe('AVAILABLE');
            expect(result.current_train_id).toBeNull();
        });

        it('should throw ApiError 404 if platform to release does not exist', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }); // getPlatformById finds nothing
            await expect(platformService.releasePlatform(999))
                .rejects.toThrow(new ApiError(404, `Platform with ID 999 not found.`));
        });
    });
});

