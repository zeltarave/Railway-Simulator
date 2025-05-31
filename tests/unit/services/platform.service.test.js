const platformService = require('../../../src/services/platform.service');
const db = require('../../../src/config/db.config');
const stationService = require('../../../src/services/station.service');
const trainService = require('../../../src/services/train.service');
const ApiError = require('../../../src/utils/ApiError');

const { UNIQUE_VIOLATION_PSQL_CODE, PLATFORM_ALLOWED_STATUSES } = require('../../../src/utils/constants');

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
                [stationId, dataWithoutStatus.platform_number, 'AVAILABLE']
            );
        });

        it('should throw ApiError 400 for invalid status value', async () => {
            const invalidData = { ...platformData, status: 'INVALID_STATUS' };
            await expect(platformService.createPlatform(invalidData))
                .rejects.toThrow(new ApiError(400, `Invalid platform status: INVALID_STATUS. Allowed statuses are: ${PLATFORM_ALLOWED_STATUSES.join(', ')}`));
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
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
            dbError.code = UNIQUE_VIOLATION_PSQL_CODE;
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
                .mockResolvedValueOnce({ rows: mockPlatforms, rowCount: 2 })
                .mockResolvedValueOnce({ rows: [{ count: '2' }], rowCount: 1 });

            const result = await platformService.getPlatformsByStationId(stationId);
            expect(result.platforms).toEqual(mockPlatforms);
            expect(result.totalPlatforms).toBe(2);
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
            expect(db.query.mock.calls[0][0]).toContain(`WHERE station_id = $1 ORDER BY platform_number ASC`);
            expect(db.query.mock.calls[0][1]).toEqual([stationId, 10, 0]);
            expect(db.query.mock.calls[1][0]).toBe('SELECT COUNT(*) FROM Platform WHERE station_id = $1');
        });

        it('should throw ApiError if station does not exist', async () => {
            stationService.getStationById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Station not found.'));
            await expect(platformService.getPlatformsByStationId(999))
                .rejects.toThrow(new ApiError(404, 'Station not found.'));
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError 500 if list query fails', async () => {
            db.query.mockRejectedValueOnce(new Error('DB list query failed'));
            await expect(platformService.getPlatformsByStationId(stationId))
                .rejects.toThrow(new ApiError(500, `Internal server error retrieving platforms for station ${stationId}.`));
        });

        it('should throw ApiError 500 if count query fails', async () => {
            db.query
                .mockResolvedValueOnce({ rows: [], rowCount: 0 })
                .mockRejectedValueOnce(new Error('DB count query failed'));
            await expect(platformService.getPlatformsByStationId(stationId))
                .rejects.toThrow(new ApiError(500, `Internal server error retrieving platforms for station ${stationId}.`));
        });
    });

    describe('updatePlatform', () => {
        const platformId = 1;
        const existingPlatform = { platform_id: platformId, station_id: 1, platform_number: 'OldNum', status: 'AVAILABLE', current_train_id: null };
        const updateData = { platform_number: 'NewNum', status: 'OCCUPIED', current_train_id: 101 };
        const mockUpdatedPlatform = { ...existingPlatform, ...updateData, status: 'OCCUPIED' };

        beforeEach(() => {
            trainService.getTrainById.mockResolvedValue({ train_id: updateData.current_train_id });
        });

        it('should update and return the platform', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedPlatform], rowCount: 1 });
            trainService.getTrainById.mockResolvedValueOnce({ train_id: updateData.current_train_id });


            const result = await platformService.updatePlatform(platformId, updateData);

            expect(result).toEqual(mockUpdatedPlatform);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1');
            expect(db.query.mock.calls[0][1]).toEqual([platformId]);
            expect(trainService.getTrainById).toHaveBeenCalledWith(updateData.current_train_id);
            expect(db.query.mock.calls[1][0]).toContain('UPDATE Platform SET');
            expect(db.query.mock.calls[1][1]).toEqual([updateData.platform_number, updateData.status.toUpperCase(), updateData.current_train_id, platformId]);
        });
        
        it('should correctly update status to uppercase', async () => {
            const statusUpdate = { status: 'maintenance' };
            const expectedUpdated = { ...existingPlatform, status: 'MAINTENANCE' };
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [expectedUpdated], rowCount: 1 });

            const result = await platformService.updatePlatform(platformId, statusUpdate);
            expect(result.status).toBe('MAINTENANCE');
            expect(db.query.mock.calls[1][1]).toEqual(['MAINTENANCE', platformId]);
        });

        it('should allow current_train_id to be set to null', async () => {
            const updateToNullTrain = { current_train_id: null, status: 'AVAILABLE' };
            const expectedPlatform = { ...existingPlatform, ...updateToNullTrain };
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [expectedPlatform], rowCount: 1 });

            const result = await platformService.updatePlatform(platformId, updateToNullTrain);
            expect(result.current_train_id).toBeNull();
            expect(trainService.getTrainById).not.toHaveBeenCalled();
            expect(db.query.mock.calls[1][1]).toEqual(['AVAILABLE', null, platformId]);
        });


        it('should throw ApiError 404 if platform to update is not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(platformService.updatePlatform(999, updateData))
                .rejects.toThrow(new ApiError(404, `Platform with ID 999 not found.`));
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1');
        });

        it('should throw ApiError 400 for invalid status value', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 });
            const invalidStatusUpdate = { status: 'INVALID' };
            await expect(platformService.updatePlatform(platformId, invalidStatusUpdate))
                .rejects.toThrow(new ApiError(400, `Invalid platform status: INVALID. Allowed statuses are: ${PLATFORM_ALLOWED_STATUSES.join(', ')}`));
        });

        it('should throw ApiError 400 if no valid fields are provided', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 });
            await expect(platformService.updatePlatform(platformId, {}))
                .rejects.toThrow(new ApiError(400, 'No valid fields provided for update.'));
        });

        it('should throw ApiError 404 if updating with non-existent train_id', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 });
            trainService.getTrainById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Train not found.'));
            const updateWithInvalidTrain = { current_train_id: 999 };
            await expect(platformService.updatePlatform(platformId, updateWithInvalidTrain))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
        });

        it('should throw ApiError 409 for unique constraint violation on platform_number', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 });
            const dbError = new Error('duplicate key');
            dbError.code = UNIQUE_VIOLATION_PSQL_CODE;
            dbError.constraint = 'platform_station_id_platform_number_key';
            db.query.mockRejectedValueOnce(dbError);
            const conflictingUpdate = { platform_number: 'ConflictNum' };

            await expect(platformService.updatePlatform(platformId, conflictingUpdate))
                .rejects.toThrow(new ApiError(409, `Platform number "${conflictingUpdate.platform_number}" already exists for station ID ${existingPlatform.station_id}.`));
        });

        it('should throw ApiError 500 for other DB errors during UPDATE', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingPlatform], rowCount: 1 });
            db.query.mockRejectedValueOnce(new Error('Other DB error for UPDATE'));
            await expect(platformService.updatePlatform(platformId, updateData))
                .rejects.toThrow(new ApiError(500, 'Internal server error updating platform.'));
        });
    });

    describe('deletePlatform', () => {
        const platformId = 1;

        it('should return true if platform is deleted successfully', async () => {
            db.query.mockResolvedValueOnce({ rows: [{ platform_id: platformId }], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 1 });

            const result = await platformService.deletePlatform(platformId);
            expect(result).toBe(true);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1');
            expect(db.query.mock.calls[1][0]).toBe('DELETE FROM Platform WHERE platform_id = $1');
            expect(db.query.mock.calls[1][1]).toEqual([platformId]);
        });

        it('should throw ApiError 404 if platform to delete is not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(platformService.deletePlatform(999))
                .rejects.toThrow(new ApiError(404, `Platform with ID 999 not found.`));
        });

        it('should return false if delete affects no rows (e.g. race condition)', async () => {
            db.query.mockResolvedValueOnce({ rows: [{ platform_id: platformId }], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 0 });

            const result = await platformService.deletePlatform(platformId);
            expect(result).toBe(false);
        });

        it('should throw ApiError 500 for DB errors during delete', async () => {
            db.query.mockResolvedValueOnce({ rows: [{ platform_id: platformId }], rowCount: 1 });
            db.query.mockRejectedValueOnce(new Error('DB delete error'));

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
            trainService.getTrainById.mockResolvedValue({ train_id: trainId });
        });
        
        it('should assign train to an available platform and return updated platform', async () => {
            db.query.mockResolvedValueOnce({ rows: [availablePlatform], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [availablePlatform], rowCount: 1 });
            trainService.getTrainById.mockResolvedValueOnce({ train_id: trainId });
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedPlatformAfterAssign], rowCount: 1 });

            const result = await platformService.assignTrainToPlatform(platformId, trainId);

            expect(result).toEqual(mockUpdatedPlatformAfterAssign);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1');
            expect(trainService.getTrainById).toHaveBeenCalledWith(trainId);
            expect(db.query.mock.calls[1][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1');
            expect(trainService.getTrainById).toHaveBeenCalledTimes(2);
            expect(db.query.mock.calls[2][0]).toContain('UPDATE Platform SET');
        });

        it('should throw ApiError 409 if platform is not AVAILABLE', async () => {
            db.query.mockResolvedValueOnce({ rows: [maintenancePlatform], rowCount: 1 });

            await expect(platformService.assignTrainToPlatform(platformId, trainId))
                .rejects.toThrow(new ApiError(409, `Platform ${maintenancePlatform.platform_number} (ID: ${platformId}) is not available. Current status: ${maintenancePlatform.status}.`));
        });

        it('should throw ApiError 409 if platform is already OCCUPIED', async () => {
            db.query.mockResolvedValueOnce({ rows: [occupiedPlatformByOther], rowCount: 1 });

            await expect(platformService.assignTrainToPlatform(platformId, trainId))
                .rejects.toThrow(new ApiError(409, `Platform ${occupiedPlatformByOther.platform_number} (ID: ${platformId}) is already occupied by train ID ${occupiedPlatformByOther.current_train_id}.`));
        });

        it('should throw ApiError 404 if platform does not exist for assignment', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(platformService.assignTrainToPlatform(999, trainId))
                .rejects.toThrow(new ApiError(404, `Platform with ID 999 not found.`));
        });

        it('should throw ApiError 404 if train does not exist for assignment', async () => {
            db.query.mockResolvedValueOnce({ rows: [availablePlatform], rowCount: 1 });
            trainService.getTrainById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Train not found.'));
            await expect(platformService.assignTrainToPlatform(platformId, 999))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
        });
    });

    describe('releasePlatform', () => {
        const platformId = 1;
        const occupiedPlatform = { platform_id: platformId, station_id: 1, platform_number: '1', status: 'OCCUPIED', current_train_id: 101 };
        const expectedReleasedPlatform = { ...occupiedPlatform, status: 'AVAILABLE', current_train_id: null };

        it('should release an occupied platform and return updated platform', async () => {
            db.query.mockResolvedValueOnce({ rows: [occupiedPlatform], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [occupiedPlatform], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [expectedReleasedPlatform], rowCount: 1 });

            const result = await platformService.releasePlatform(platformId);

            expect(result).toEqual(expectedReleasedPlatform);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1');
            expect(db.query.mock.calls[1][0]).toBe('SELECT * FROM Platform WHERE platform_id = $1');
            expect(db.query.mock.calls[2][0]).toContain('UPDATE Platform SET');
            expect(trainService.getTrainById).not.toHaveBeenCalled();
        });

        it('should still set to AVAILABLE if platform was already available', async () => {
            const alreadyAvailablePlatform = { ...occupiedPlatform, status: 'AVAILABLE', current_train_id: null };
            db.query.mockResolvedValueOnce({ rows: [alreadyAvailablePlatform], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [alreadyAvailablePlatform], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [alreadyAvailablePlatform], rowCount: 1 });

            const result = await platformService.releasePlatform(platformId);
            expect(result.status).toBe('AVAILABLE');
            expect(result.current_train_id).toBeNull();
        });

        it('should throw ApiError 404 if platform to release does not exist', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(platformService.releasePlatform(999))
                .rejects.toThrow(new ApiError(404, `Platform with ID 999 not found.`));
        });
    });

    describe('findAvailablePlatform', () => {
        const stationId = 1;
        const mockAvailablePlatform = { platform_id: 10, station_id: stationId, platform_number: '1A', status: 'AVAILABLE', current_train_id: null };

        beforeEach(() => {
            // Mock di default per stationService.getStationById che ha successo
            stationService.getStationById.mockResolvedValue({ station_id: stationId, name: 'Stazione Esistente' });
        });

        it('should return an available platform if one exists', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockAvailablePlatform], rowCount: 1 });

            const result = await platformService.findAvailablePlatform(stationId);

            expect(result).toEqual(mockAvailablePlatform);
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining("WHERE station_id = $1 AND status = 'AVAILABLE' AND current_train_id IS NULL ORDER BY platform_number ASC LIMIT 1"),
                [stationId]
            );
        });

        it('should return null if no available platform exists', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            const result = await platformService.findAvailablePlatform(stationId);

            expect(result).toBeNull();
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining("WHERE station_id = $1 AND status = 'AVAILABLE' AND current_train_id IS NULL"),
                [stationId]
            );
        });

        it('should use preferredOrder DESC if provided', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockAvailablePlatform], rowCount: 1 });

            await platformService.findAvailablePlatform(stationId, 'DESC');

            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining("ORDER BY platform_number DESC LIMIT 1"),
                [stationId]
            );
        });
        
        it('should default to ASC if preferredOrder is invalid', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockAvailablePlatform], rowCount: 1 });

            await platformService.findAvailablePlatform(stationId, 'INVALID_ORDER');

            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining("ORDER BY platform_number ASC LIMIT 1"),
                [stationId]
            );
        });

        it('should throw ApiError if stationService.getStationById fails', async () => {
            stationService.getStationById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Station not found for platform search.'));

            await expect(platformService.findAvailablePlatform(stationId))
                .rejects.toThrow(new ApiError(404, 'Station not found for platform search.'));
            expect(db.query).not.toHaveBeenCalled();
        });

        it('should throw ApiError 500 if database query fails', async () => {
            const dbError = new Error('DB query failed during findAvailablePlatform');
            db.query.mockRejectedValueOnce(dbError);

            await expect(platformService.findAvailablePlatform(stationId))
                .rejects.toThrow(new ApiError(500, `Internal server error finding available platform for station ${stationId}.`));
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
        });
    });
});

