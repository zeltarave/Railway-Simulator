const stationService = require('../../../src/services/station.service');
const db = require('../../../src/config/db.config');
const ApiError = require('../../../src/utils/ApiError');

jest.mock('../../../src/config/db.config', () => ({
    query: jest.fn(),
    getClient: jest.fn().mockResolvedValue({ release: jest.fn() }),
    pool: { end: jest.fn() }
}));

const UNIQUE_VIOLATION_PSQL_CODE = '23505'; // PostgreSQL error code for unique_violation
const DEFAULT_SORT_BY = 'name'; // Default sort column
const DEFAULT_ORDER = 'ASC'; // Default sort order

describe('Station Service - Unit Tests', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('getAllStations', () => {
        const mockStations = [
            { station_id: 1, name: 'Station A', city: 'City A', country_code: 'CA' },
            { station_id: 2, name: 'Station B', city: 'City B', country_code: 'CB' }
        ];
        const mockCountResult = { rows: [{ count: '2' }], rowCount: 1 };
        const mockEmptyStationsResult = { rows: [], rowCount: 0 };
        const mockEmptyCountResult = { rows: [{ count: '0' }], rowCount: 1 };

        it('should return stations with default pagination and default sorting (name, ASC) if no options provided', async () => {
            db.query
                .mockResolvedValueOnce({ rows: mockStations, rowCount: mockStations.length })
                .mockResolvedValueOnce(mockCountResult);

            const result = await stationService.getAllStations({});

            expect(result.stations).toEqual(mockStations);
            expect(result.totalStations).toBe(2);
            expect(db.query.mock.calls[0][0]).toContain(`ORDER BY ${DEFAULT_SORT_BY} ${DEFAULT_ORDER}`);
            expect(db.query.mock.calls[0][1]).toEqual([10, 0]);
            expect(db.query.mock.calls[1][0]).toBe('SELECT COUNT(*) FROM Station');
        });

        it('should use provided limit, offset, sortBy (if valid), and order (if valid)', async () => {
            const options = { limit: 5, offset: 5, sortBy: 'city', order: 'DESC' };
            db.query
                .mockResolvedValueOnce(mockEmptyStationsResult)
                .mockResolvedValueOnce(mockEmptyCountResult);

            await stationService.getAllStations(options);

            expect(db.query.mock.calls[0][0]).toContain(`ORDER BY ${options.sortBy} ${options.order.toUpperCase()}`);
            expect(db.query.mock.calls[0][1]).toEqual([options.limit, options.offset]);
        });

        it('should use default sortBy if provided sortBy is invalid or not in whitelist', async () => {
            const options = { sortBy: 'invalidColumn; --', order: 'ASC' };
            db.query
                .mockResolvedValueOnce(mockEmptyStationsResult)
                .mockResolvedValueOnce(mockEmptyCountResult);

            await stationService.getAllStations(options);
            expect(db.query.mock.calls[0][0]).toContain(`ORDER BY ${DEFAULT_SORT_BY} ${options.order.toUpperCase()}`);
        });

        it('should use default order if provided order is invalid or not in whitelist', async () => {
            const options = { sortBy: 'name', order: 'INVALID_ORDER' };
            db.query
                .mockResolvedValueOnce(mockEmptyStationsResult)
                .mockResolvedValueOnce(mockEmptyCountResult);

            await stationService.getAllStations(options);
            expect(db.query.mock.calls[0][0]).toContain(`ORDER BY ${options.sortBy} ${DEFAULT_ORDER}`);
        });
        
        it('should correctly handle case-insensitivity for valid order parameters (e.g., "desc" becomes "DESC")', async () => {
            const options = { sortBy: 'city', order: 'desc' };
            db.query
                .mockResolvedValueOnce(mockEmptyStationsResult)
                .mockResolvedValueOnce(mockEmptyCountResult);

            await stationService.getAllStations(options);
            expect(db.query.mock.calls[0][0]).toContain(`ORDER BY ${options.sortBy} DESC`);
        });

        it('should use default sortBy and default order if both are invalid', async () => {
            const options = { sortBy: 'invalidColumn; --', order: 'INVALID_ORDER' };
            db.query
                .mockResolvedValueOnce(mockEmptyStationsResult)
                .mockResolvedValueOnce(mockEmptyCountResult);

            await stationService.getAllStations(options);
            expect(db.query.mock.calls[0][0]).toContain(`ORDER BY ${DEFAULT_SORT_BY} ${DEFAULT_ORDER}`);
        });

        it('should return an empty array and totalStations NaN if count query result is malformed', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            const result = await stationService.getAllStations();
            expect(result.stations).toEqual([]);
            expect(result.totalStations).toBeNaN();
        });

        it('should return totalStations 0 if count query returns count "0"', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            db.query.mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });

            const result = await stationService.getAllStations();
            expect(result.stations).toEqual([]);
            expect(result.totalStations).toBe(0);
        });
    });

    describe('getStationById', () => {
        it('should return a station if found', async () => {
            const mockStation = { station_id: 1, name: 'Test Station', city: 'Test City', country_code: 'TS' };
            db.query.mockResolvedValueOnce({ rows: [mockStation], rowCount: 1 });

            const station = await stationService.getStationById(1);

            expect(station).toEqual(mockStation);
            expect(db.query).toHaveBeenCalledWith('SELECT * FROM Station WHERE station_id = $1', [1]);
        });

        it('should throw ApiError 404 if station not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(stationService.getStationById(99))
                .rejects.toMatchObject({
                    statusCode: 404,
                    message: 'Station not found.'
                });

            expect(db.query).toHaveBeenCalledWith('SELECT * FROM Station WHERE station_id = $1', [99]);
        });

        it('should throw an error if database query fails', async () => {
            const dbError = new Error('DB query failed');
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.getStationById(1)).rejects.toThrow(dbError);
        });
    });

    describe('createStation', () => {
        it('should create and return a new station', async () => {
            const newStationData = { name: 'New Station', city: 'New City', country_code: 'NC' };
            const createdStation = { station_id: 2, ...newStationData };
            db.query.mockResolvedValueOnce({ rows: [createdStation], rowCount: 1 });

            const station = await stationService.createStation(newStationData);

            const exactSqlQuery = 'INSERT INTO Station (name, city, country_code) VALUES ($1, $2, $3) RETURNING *';
            const exactSqlValues = [newStationData.name, newStationData.city, newStationData.country_code];
            expect(station).toEqual(createdStation);
            expect(db.query).toHaveBeenCalledWith(
                exactSqlQuery,
                exactSqlValues);
        });

        it('should throw ApiError 409 if station name already exists (unique_violation)', async () => {
            const newStationData = { name: 'Existing Station', city: 'Any City', country_code: 'AC' };
            const dbError = new Error('duplicate key value violates unique constraint');
            dbError.code = UNIQUE_VIOLATION_PSQL_CODE; // Codice errore PostgreSQL per unique_violation
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.createStation(newStationData))
                .rejects.toThrow(new ApiError(409, `Station with name "${newStationData.name}" already exists.`));
        });

        it('should handle other database errors as Internal Server Error', async () => {
            const newStationData = { name: 'Error Station', city: 'Any City', country_code: 'AC' };
            const dbError = new Error('Some unexpected DB error');
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.createStation(newStationData))
                .rejects.toThrow(new ApiError(500, 'Internal server error'));
        });
    });

    describe('updateStation', () => {
        let stationId;
        let existingStation;
        let fullUpdateData;
        let partialUpdateNameOnly;
        let emptyUpdateData;
        
        let mockUpdatedStationFull;
        let mockUpdatedStationNameOnly;
        let mockStationAfterEmptyUpdate;

        const baseTimestamp = '2025-01-01T00:00:00.000Z';
        const afterUpdateTimestamp = '2025-01-01T01:00:00.000Z';

        beforeEach(() => {
            jest.clearAllMocks();

            stationId = 1;
            existingStation = {
                station_id: stationId,
                name: 'Old Station Name',
                city: 'Old City',
                country_code: 'OC',
                created_at: '2024-12-01T00:00:00.000Z',
                updated_at: baseTimestamp
            };

            fullUpdateData = {
                name: 'New Station Name',
                city: 'New City',
                country_code: 'NC'
            };

            partialUpdateNameOnly = {
                name: 'Only Name Updated'
            };

            emptyUpdateData = {};

            mockUpdatedStationFull = {
                ...existingStation,
                ...fullUpdateData,
                updated_at: afterUpdateTimestamp
            };

            mockUpdatedStationNameOnly = {
                ...existingStation,
                name: partialUpdateNameOnly.name,
                updated_at: afterUpdateTimestamp
            };
            
            mockStationAfterEmptyUpdate = {
                ...existingStation,
                updated_at: afterUpdateTimestamp
            };
        });

        it('should update all fields and return the updated station if full data is provided', async () => {
            db.query
                .mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 })
                .mockResolvedValueOnce({ rows: [mockUpdatedStationFull], rowCount: 1 });

            const result = await stationService.updateStation(stationId, fullUpdateData);

            expect(result).toEqual(mockUpdatedStationFull);
            expect(db.query).toHaveBeenCalledWith('SELECT * FROM Station WHERE station_id = $1', [stationId]);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE Station SET name = $1, city = $2, country_code = $3 WHERE station_id = $4 RETURNING *'),
                [fullUpdateData.name, fullUpdateData.city, fullUpdateData.country_code, stationId]
            );
        });

        it('should update only the name when only name is provided, keeping other fields', async () => {
            db.query
                .mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 })
                .mockResolvedValueOnce({ rows: [mockUpdatedStationNameOnly], rowCount: 1 });

            const result = await stationService.updateStation(stationId, partialUpdateNameOnly);

            expect(result).toEqual(mockUpdatedStationNameOnly);
            expect(db.query.mock.calls[1][1]).toEqual([
                partialUpdateNameOnly.name,
                existingStation.city,
                existingStation.country_code,
                stationId
            ]);
        });

        it('should "update" with existing values (but new timestamp) if an empty update object is provided', async () => {
            db.query
                .mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 })
                .mockResolvedValueOnce({ rows: [mockStationAfterEmptyUpdate], rowCount: 1 });

            const result = await stationService.updateStation(stationId, emptyUpdateData);

            expect(result).toEqual(mockStationAfterEmptyUpdate);
            expect(db.query.mock.calls[1][1]).toEqual([
                existingStation.name,
                existingStation.city,
                existingStation.country_code,
                stationId
            ]);
        });
        
        it('should throw ApiError 404 if station to update is not found (from getStationById)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(stationService.updateStation(stationId, fullUpdateData))
                .rejects.toMatchObject({
                    statusCode: 404,
                    message: 'Station not found.'
                });
            expect(db.query).toHaveBeenCalledTimes(1);
        });

        it('should throw ApiError 404 if UPDATE query affects no rows after successful getStationById', async () => {
            db.query
                .mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 })
                .mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(stationService.updateStation(stationId, fullUpdateData))
                .rejects.toMatchObject({
                    statusCode: 404,
                    message: 'Station not found for update, or no changes made that would return rows.'
                });
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 409 if updated station name conflicts with an existing one', async () => {
            const dbError = new Error('duplicate key value violates unique constraint');
            dbError.code = UNIQUE_VIOLATION_PSQL_CODE;

            db.query
                .mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 })
                .mockRejectedValueOnce(dbError);

            await expect(stationService.updateStation(stationId, fullUpdateData))
                .rejects.toMatchObject({
                    statusCode: 409,
                    message: `Station with name "${fullUpdateData.name}" already exists.`
                });
        });

        it('should throw ApiError 500 for other database errors during the UPDATE operation', async () => {
            const dbError = new Error('Some unexpected DB error during update');

            db.query
                .mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 })
                .mockRejectedValueOnce(dbError);

            await expect(stationService.updateStation(stationId, fullUpdateData))
                .rejects.toMatchObject({
                    statusCode: 500,
                    message: 'Internal server error during station update.'
                });
        });

        it('should propagate a generic DB error from the initial getStationById call', async () => {
            const dbError = new Error('Generic DB error from getStationById');
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.updateStation(stationId, fullUpdateData))
                .rejects.toThrow(dbError);
            
            expect(db.query).toHaveBeenCalledTimes(1);
        });
    });

    describe('deleteStation', () => {
        const stationId = 1;
        const existingStation = { station_id: stationId, name: 'Test Station', city: 'Test City', country_code: 'TS' };

        it('should return true if station is found and deleted successfully', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 1 });

            const result = await stationService.deleteStation(stationId);

            expect(result).toBe(true);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Station WHERE station_id = $1');
            expect(db.query.mock.calls[0][1]).toEqual([stationId]);
            expect(db.query.mock.calls[1][0]).toMatch('DELETE FROM Station WHERE station_id = \$1 RETURNING \*');
            expect(db.query.mock.calls[1][1]).toEqual([stationId]);
        });

        it('should throw ApiError 404 if station to delete is not found (propagated from getStationById)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(stationService.deleteStation(stationId))
                .rejects.toThrow(new ApiError(404, 'Station not found.'));
        });

        it('should return false if delete operation affects no rows (e.g., race condition, station deleted just before)', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 0 });

            const result = await stationService.deleteStation(stationId);
            expect(result).toBe(false);
        });


        it('should propagate database errors from DELETE operation', async () => {
            const dbError = new Error('DB error during delete');
            db.query.mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 });
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.deleteStation(stationId))
                .rejects.toThrow(new ApiError(500, 'Internal server error during station deletion.'));

            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should propagate generic DB error from getStationById call before attempting delete', async () => {
            const dbError = new Error('Generic DB error from getStationById during delete');
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.deleteStation(stationId))
                .rejects.toThrow(dbError);

            expect(db.query).toHaveBeenCalledTimes(1);
        });
    });
});