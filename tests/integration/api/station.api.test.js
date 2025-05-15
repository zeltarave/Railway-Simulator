const request = require('supertest');

process.env.NODE_ENV = 'test';


const app = require('../../../src/app');
const db = require('../../../src/config/db.config');
const stationService = require('../../../src/services/station.service');

// Funzione helper per pulire le tabelle del database di test
const cleanDatabase = async () => {
    try {
        await db.query('DELETE FROM TrainRoute');
        await db.query('DELETE FROM Announcement');
        await db.query('DELETE FROM Platform');
        await db.query('DELETE FROM Train');
        await db.query('DELETE FROM Station');

        console.log('Test database cleaned successfully.');
    } catch (error) {
        console.error("Error cleaning database:", error.message);
        console.error("Make sure the table 'Station' (or 'station') exists in your test database and other dependent tables are handled.");
        throw error;
    }
};

describe('Stations API - Integration Tests (/api/v1/stations)', () => {
    let server;

    beforeAll(async () => {
        if (!process.env.DB_DATABASE || !process.env.DB_DATABASE.endsWith('_test_db')) {
            throw new Error(`Running tests on a non-test database is forbidden! Current DB: ${process.env.DB_DATABASE}. Ensure DB_DATABASE in .env.test ends with '_test_db'.`);
        }

        try {
            await db.query('SELECT 1 FROM Station LIMIT 1');
        } catch (error) {
            throw error;
        }
    });

    beforeEach(async () => {
        await cleanDatabase();
    });

    afterAll(async () => {
        await db.pool.end();
        if (server) {
            server.close();
        }
    });

    describe('GET /api/v1/stations', () => {
        it('should return an empty array and totalStations 0 if no stations exist', async () => {
            const response = await request(app)
                .get('/api/v1/stations')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.stations).toEqual([]);
            expect(response.body.totalStations).toBe(0);
        });

        it('should return a list of stations with default pagination and sorting', async () => {
            await stationService.createStation({ name: 'Bologna Centrale', city: 'Bologna', country_code: 'IT' });
            await stationService.createStation({ name: 'Firenze SMN', city: 'Firenze', country_code: 'IT' });
            await stationService.createStation({ name: 'Ancona Centrale', city: 'Ancona', country_code: 'IT' });


            const response = await request(app)
                .get('/api/v1/stations')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.stations.length).toBe(3);
            expect(response.body.totalStations).toBe(3);
            expect(response.body.stations[0].name).toBe('Ancona Centrale');
            expect(response.body.stations[1].name).toBe('Bologna Centrale');
            expect(response.body.stations[2].name).toBe('Firenze SMN');
        });

        it('should respect pagination parameters (limit, offset)', async () => {
            await stationService.createStation({ name: 'S1', city: 'C1', country_code: 'C1' });
            await stationService.createStation({ name: 'S2', city: 'C2', country_code: 'C2' });
            await stationService.createStation({ name: 'S3', city: 'C3', country_code: 'C3' });

            const response = await request(app)
                .get('/api/v1/stations?limit=1&offset=1&sortBy=name&order=ASC')
                .expect(200);

            expect(response.body.stations.length).toBe(1);
            expect(response.body.totalStations).toBe(3);
            expect(response.body.stations[0].name).toBe('S2');
        });

        it('should respect sorting parameters (sortBy, order)', async () => {
            await stationService.createStation({ name: 'Station C', city: 'City Gamma', country_code: 'IT' });
            await stationService.createStation({ name: 'Station A', city: 'City Alpha', country_code: 'IT' });
            await stationService.createStation({ name: 'Station B', city: 'City Beta', country_code: 'IT' });

            const response = await request(app)
                .get('/api/v1/stations?sortBy=city&order=DESC')
                .expect(200);

            expect(response.body.stations.length).toBe(3);
            expect(response.body.stations[0].city).toBe('City Gamma');
            expect(response.body.stations[1].city).toBe('City Beta');
            expect(response.body.stations[2].city).toBe('City Alpha');
        });

        it('should use default sorting if sortBy is invalid', async () => {
            await stationService.createStation({ name: 'Station C', city: 'City Gamma', country_code: 'IT' });
            await stationService.createStation({ name: 'Station A', city: 'City Alpha', country_code: 'IT' });

            const response = await request(app)
                .get('/api/v1/stations?sortBy=invalidColumn&order=ASC')
                .expect(200);

            expect(response.body.stations[0].name).toBe('Station A');
            expect(response.body.stations[1].name).toBe('Station C');
        });
    });

    describe('POST /api/v1/stations', () => {
        it('should create a new station with valid data and return 201', async () => {
            const newStation = { name: 'Roma Termini Test', city: 'Roma', country_code: 'IT' };
            const response = await request(app)
                .post('/api/v1/stations')
                .send(newStation)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.station).toHaveProperty('station_id');
            expect(response.body.station.name).toBe(newStation.name);
            expect(response.body.station.city).toBe(newStation.city);

            const dbRes = await db.query('SELECT * FROM Station WHERE name = $1', [newStation.name]);
            expect(dbRes.rowCount).toBe(1);
            expect(dbRes.rows[0].city).toBe(newStation.city);
        });

        it('should return 400 for missing required fields (e.g., name)', async () => {
            const invalidStation = { city: 'Milano' };
            const response = await request(app)
                .post('/api/v1/stations')
                .send(invalidStation)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors).toBeInstanceOf(Array);
            expect(response.body.errors.some(err => err.field === 'name' && err.message.includes('Station name is required'))).toBe(true);
        });

        it('should return 409 if station name already exists', async () => {
            const stationData = { name: 'Napoli Centrale Test', city: 'Napoli', country_code: 'IT' };
            await stationService.createStation(stationData);

            const response = await request(app)
                .post('/api/v1/stations')
                .send(stationData)
                .expect(409);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain(`Station with name "${stationData.name}" already exists.`);
        });
    });

    describe('GET /api/v1/stations/:stationId', () => {
        let testStation;
        beforeEach(async () => {
            testStation = await stationService.createStation({ name: 'Venezia Mestre', city: 'Venezia', country_code: 'IT' });
        });

        it('should return station details for a valid ID', async () => {
            const response = await request(app)
                .get(`/api/v1/stations/${testStation.station_id}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.station.name).toBe(testStation.name);
        });

        it('should return 404 if station ID does not exist', async () => {
            const nonExistentId = 99999;
            const response = await request(app)
                .get(`/api/v1/stations/${nonExistentId}`)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Station not found.');
        });

        it('should return 400 for an invalid station ID format (e.g., not an integer)', async () => {
            const invalidId = 'abc';
            const response = await request(app)
                .get(`/api/v1/stations/${invalidId}`)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'stationId' && err.message.includes('must be a positive integer'))).toBe(true);
        });
    });

    describe('PUT /api/v1/stations/:stationId', () => {
        let stationToUpdate;
        beforeEach(async () => {
            stationToUpdate = await stationService.createStation({ name: 'Torino Porta Nuova', city: 'Torino', country_code: 'IT' });
        });

        it('should update an existing station with valid data and return 200', async () => {
            const updatePayload = { name: 'Torino Porta Susa', city: 'Torino Superiore' };
            const response = await request(app)
                .put(`/api/v1/stations/${stationToUpdate.station_id}`)
                .send(updatePayload)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.station.name).toBe(updatePayload.name);
            expect(response.body.station.city).toBe(updatePayload.city);
            expect(response.body.station.country_code).toBe(stationToUpdate.country_code);

            const dbRes = await db.query('SELECT * FROM Station WHERE station_id = $1', [stationToUpdate.station_id]);
            expect(dbRes.rows[0].name).toBe(updatePayload.name);
        });

        it('should return 404 if station ID to update does not exist', async () => {
            const nonExistentId = 99999;
            const updatePayload = { name: 'Non Existent Update' };
            const response = await request(app)
                .put(`/api/v1/stations/${nonExistentId}`)
                .send(updatePayload)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Station not found.');
        });

        it('should return 400 for invalid update data (e.g., name too short)', async () => {
            const invalidUpdatePayload = { name: 'X' };
            const response = await request(app)
                .put(`/api/v1/stations/${stationToUpdate.station_id}`)
                .send(invalidUpdatePayload)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'name' && err.message.includes('must be between 2 and 255 characters'))).toBe(true);
        });

        it('should return 409 if updated name conflicts with another existing station', async () => {
            const otherStation = await stationService.createStation({ name: 'Milano Centrale', city: 'Milano', country_code: 'IT' });
            const updatePayload = { name: otherStation.name };

            const response = await request(app)
                .put(`/api/v1/stations/${stationToUpdate.station_id}`)
                .send(updatePayload)
                .expect(409);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain(`Station with name "${otherStation.name}" already exists.`);
        });
    });

    describe('DELETE /api/v1/stations/:stationId', () => {
        let stationToDelete;
        beforeEach(async () => {
            stationToDelete = await stationService.createStation({ name: 'Pisa Centrale', city: 'Pisa', country_code: 'IT' });
        });

        it('should delete an existing station and return 204', async () => {
            await request(app)
                .delete(`/api/v1/stations/${stationToDelete.station_id}`)
                .expect(204);

            const dbRes = await db.query('SELECT * FROM Station WHERE station_id = $1', [stationToDelete.station_id]);
            expect(dbRes.rowCount).toBe(0);
        });

        it('should return 404 if station ID to delete does not exist', async () => {
            const nonExistentId = 99999;
            const response = await request(app)
                .delete(`/api/v1/stations/${nonExistentId}`)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Station not found.');
        });

        it('should return 400 for an invalid station ID format for delete', async () => {
            const invalidId = 'xyz';
            const response = await request(app)
                .delete(`/api/v1/stations/${invalidId}`)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors).toBeInstanceOf(Array);
            expect(response.body.errors.some(error => error.field === 'stationId' && error.message.includes('must be a positive integer'))).toBe(true);
        });
    });
});

