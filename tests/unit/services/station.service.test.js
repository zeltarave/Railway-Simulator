// tests/unit/services/station.service.test.js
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

    describe('getStationById', () => {
        it('should return a station if found', async () => {
            const mockStation = { station_id: 1, name: 'Test Station', city: 'Test City', country_code: 'TS' };
            db.query.mockResolvedValueOnce({ rows: [mockStation], rowCount: 1 });

            const station = await stationService.getStationById(1);

            expect(station).toEqual(mockStation);
            expect(db.query).toHaveBeenCalledWith('SELECT * FROM Station WHERE station_id = $1', [1]);
        });

        it('should return null if station not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            const station = await stationService.getStationById(99);

            expect(station).toBeNull();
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

            expect(station).toEqual(createdStation);
            expect(db.query).toHaveBeenCalledWith(
                'INSERT INTO Station (name, city, country_code) VALUES ($1, $2, $3) RETURNING *',
                [newStationData.name, newStationData.city, newStationData.country_code]
            );
        });

        it('should throw ApiError 409 if station name already exists (unique_violation)', async () => {
            const newStationData = { name: 'Existing Station', city: 'Any City', country_code: 'AC' };
            const dbError = new Error('duplicate key value violates unique constraint');
            dbError.code = '23505'; // Codice errore PostgreSQL per unique_violation
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.createStation(newStationData))
                .rejects.toThrow(new ApiError(409, `Station with name "${newStationData.name}" already exists.`));
        });

        it('should re-throw other database errors', async () => {
            const newStationData = { name: 'Error Station', city: 'Any City', country_code: 'AC' };
            const dbError = new Error('Some other DB error');
            db.query.mockRejectedValueOnce(dbError);

            await expect(stationService.createStation(newStationData)).rejects.toThrow(dbError);
        });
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

});