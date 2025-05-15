const stationService = require('../../../src/services/station.service');
const db = require('../../../src/config/db.config');
const ApiError = require('../../../src/utils/ApiError');

jest.mock('../../../src/config/db.config', () => ({
    query: jest.fn(),
    getClient: jest.fn().mockResolvedValue({ release: jest.fn() }),
    pool: { end: jest.fn() }
}));

describe('Station Service - Unit Tests', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('getAllStations', () => {
        it('should return stations with pagination and default sorting', async () => {
            const mockStations = [
                { station_id: 1, name: 'Station A', city: 'City A', country_code: 'CA' },
                { station_id: 2, name: 'Station B', city: 'City B', country_code: 'CB' }
            ];
            db.query
                .mockResolvedValueOnce({ rows: mockStations, rowCount: mockStations.length })
                .mockResolvedValueOnce({ rows: [{ count: '2' }], rowCount: 1 });

            const result = await stationService.getAllStations({ limit: 10, offset: 0, sortBy: 'name', order: 'ASC' });

            expect(result.stations).toEqual(mockStations);
            expect(result.totalStations).toBe(2);
            expect(db.query).toHaveBeenCalledWith(expect.stringContaining('ORDER BY name ASC'), [10, 0]);
            expect(db.query).toHaveBeenCalledWith('SELECT COUNT(*) FROM Station');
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
                    message: 'Station not found'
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
            dbError.code = '23505'; // Codice errore PostgreSQL per unique_violation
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
        const stationId = 1;
        const existingStation = { station_id: stationId, name: 'Old Name', city: 'Old City', country_code: 'OC' };
        const updateData = { name: 'Updated Name', city: 'Updated City' };
        const updatedStationData = { ...existingStation, ...updateData };

        it('should update and return the station if found and data is valid', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [updatedStationData], rowCount: 1 });

            const result = await stationService.updateStation(stationId, updateData);

            expect(result).toEqual(updatedStationData);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Station WHERE station_id = $1');
            expect(db.query.mock.calls[0][1]).toEqual([stationId]);
            expect(db.query.mock.calls[1][0]).toMatch('UPDATE Station SET name = \$1, city = \$2, country_code = \$3 WHERE station_id = \$4 RETURNING \*');
            expect(db.query.mock.calls[1][1]).toEqual([updateData.name, updateData.city, existingStation.country_code, stationId]);
        });

        it('should correctly use existing values if not provided in updateData', async () => {
            const partialUpdateData = { name: 'Only Name Updated' };
            const expectedUpdatedStation = { ...existingStation, name: 'Only Name Updated' };

            db.query.mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [expectedUpdatedStation], rowCount: 1 });

            await stationService.updateStation(stationId, partialUpdateData);

            expect(db.query.mock.calls[1][1]).toEqual([
                partialUpdateData.name,
                existingStation.city,
                existingStation.country_code,
                stationId
            ]);
        });

        it('should throw ApiError 404 if station to update is not found (propagated from getStationById)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(stationService.updateStation(stationId, updateData))
                .rejects.toThrow(new ApiError(404, 'Station not found'));
        });


        it('should throw ApiError 409 if updated station name conflicts with an existing one', async () => {
            const dbError = new Error('duplicate key value violates unique constraint');
            dbError.code = '23505';

            db.query.mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 });
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.updateStation(stationId, updateData))
                .rejects.toThrow(new ApiError(409, `Station with name "${updateData.name}" already exists.`));
        });

        it('should handle other database errors during update as Internal Server Error', async () => {
            const dbError = new Error('Some unexpected DB error during update');

            db.query.mockResolvedValueOnce({ rows: [existingStation], rowCount: 1 });
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.updateStation(stationId, updateData))
                .rejects.toThrow(new ApiError(500, 'Internal server error'));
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
                .rejects.toThrow(new ApiError(404, 'Station not found'));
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
    });
});