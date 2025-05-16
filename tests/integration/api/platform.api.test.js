const request = require('supertest');
const path = require('path');

process.env.NODE_ENV = 'test';

const app = require('../../../src/app');
const db = require('../../../src/config/db.config');
const stationService = require('../../../src/services/station.service');
const trainService = require('../../../src/services/train.service');
const platformService = require('../../../src/services/platform.service');

// Funzione helper per pulire le tabelle del DB di test
const cleanDatabase = async () => {
    try {
        await db.query('DELETE FROM TrainRoute');
        await db.query('DELETE FROM Announcement');
        await db.query('DELETE FROM Platform');
        await db.query('DELETE FROM Train');
        await db.query('DELETE FROM Station');
        console.log('Test database (Platform and dependencies) cleaned.');
    } catch (error) {
        console.error("Error cleaning database for Platform tests:", error.message);
        throw error;
    }
};

describe('Platforms API - Integration Tests', () => {
    let testStation1;
    let testTrain1, testTrain2;

    beforeAll(async () => {
        if (!process.env.DB_DATABASE || !process.env.DB_DATABASE.endsWith('_test_db')) {
            throw new Error(`Running tests on a non-test database is forbidden! DB: ${process.env.DB_DATABASE}`);
        }
        try {
            await db.query('SELECT 1 FROM Station LIMIT 1');
            await db.query('SELECT 1 FROM Train LIMIT 1');
            await db.query('SELECT 1 FROM Platform LIMIT 1');
        } catch (e) {
            console.error("ERROR: Test database or tables (Station, Train, Platform) not set up correctly.", e.message);
            throw e;
        }
    });

    beforeEach(async () => {
        await cleanDatabase();
        testStation1 = await stationService.createStation({ name: 'Stazione Centrale Test', city: 'PlatformCity', country_code: 'IT' });
        testTrain1 = await trainService.createTrain({ train_number: 'PLT-TRN-001', type: 'Espresso', operator: 'PlatformRail' });
        testTrain2 = await trainService.createTrain({ train_number: 'PLT-TRN-002', type: 'Intercity', operator: 'PlatformRail' });
    });

    afterAll(async () => {
        await db.pool.end();
    });

    describe('POST /api/v1/stations/:stationId/platforms', () => {
        it('should create a new platform for a station and return 201', async () => {
            const platformData = { platform_number: '1A', status: 'AVAILABLE' };
            const response = await request(app)
                .post(`/api/v1/stations/${testStation1.station_id}/platforms`)
                .send(platformData)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.platform).toHaveProperty('platform_id');
            expect(response.body.platform.station_id).toBe(testStation1.station_id);
            expect(response.body.platform.platform_number).toBe(platformData.platform_number);
            expect(response.body.platform.status).toBe(platformData.status.toUpperCase());

            const dbRes = await db.query('SELECT * FROM Platform WHERE platform_number = $1 AND station_id = $2', [platformData.platform_number, testStation1.station_id]);
            expect(dbRes.rowCount).toBe(1);
        });

        it('should return 400 for missing platform_number', async () => {
            const platformData = { status: 'AVAILABLE' };
            const response = await request(app)
                .post(`/api/v1/stations/${testStation1.station_id}/platforms`)
                .send(platformData)
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'platform_number' && e.message.includes('required'))).toBe(true);
        });

        it('should return 400 for invalid status value', async () => {
            const platformData = { platform_number: '2B', status: 'INVALID_STATUS_VALUE' };
            const response = await request(app)
                .post(`/api/v1/stations/${testStation1.station_id}/platforms`)
                .send(platformData)
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'status' && e.message.includes('must be one of:'))).toBe(true);
        });

        it('should return 404 if stationId does not exist', async () => {
            const platformData = { platform_number: '3C', status: 'AVAILABLE' };
            const response = await request(app)
                .post(`/api/v1/stations/99999/platforms`)
                .send(platformData)
                .expect(404);
            expect(response.body.message).toBe('Station not found.');
        });

        it('should return 409 if platform_number already exists for that station', async () => {
            const platformData = { platform_number: '1A', status: 'AVAILABLE' };
            await platformService.createPlatform({ station_id: testStation1.station_id, ...platformData });

            const response = await request(app)
                .post(`/api/v1/stations/${testStation1.station_id}/platforms`)
                .send(platformData)
                .expect(409);
            expect(response.body.message).toContain(`Platform number "${platformData.platform_number}" already exists`);
        });
    });

    describe('GET /api/v1/stations/:stationId/platforms', () => {
        let platform1, platform2;
        beforeEach(async () => {
            platform1 = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'P2', status: 'OCCUPIED' });
            platform2 = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'P1', status: 'AVAILABLE' });
        });

        it('should list all platforms for a station with default sorting (platform_number ASC)', async () => {
            const response = await request(app)
                .get(`/api/v1/stations/${testStation1.station_id}/platforms`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.station_id).toBe(testStation1.station_id);
            expect(response.body.platforms).toBeInstanceOf(Array);
            expect(response.body.platforms.length).toBe(2);
            expect(response.body.totalPlatforms).toBe(2);
            expect(response.body.platforms[0].platform_number).toBe('P1');
            expect(response.body.platforms[1].platform_number).toBe('P2');
        });

        it('should respect pagination and custom sorting', async () => {
             await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'P3', status: 'MAINTENANCE' });
            const response = await request(app)
                .get(`/api/v1/stations/${testStation1.station_id}/platforms?limit=1&offset=1&sortBy=status&order=ASC`)
                .expect(200);

            expect(response.body.platforms.length).toBe(1);
            expect(response.body.totalPlatforms).toBe(3);
            expect(response.body.platforms[0].status).toBe('MAINTENANCE');
        });
        
        it('should filter by status if status query param is provided and valid', async () => {
            const response = await request(app)
                .get(`/api/v1/stations/${testStation1.station_id}/platforms?status=AVAILABLE`)
                .expect(200);

            expect(response.body.platforms.length).toBe(1);
            expect(response.body.platforms[0].platform_number).toBe('P1');
            expect(response.body.platforms[0].status).toBe('AVAILABLE');
            expect(response.body.totalFiltered).toBe(1);
            expect(response.body.totalPlatforms).toBe(2);
        });

        it('should return 400 if status query param is invalid', async () => {
            const response = await request(app)
                .get(`/api/v1/stations/${testStation1.station_id}/platforms?status=INVALID`)
                .expect(400);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(e => e.field === 'status' && e.message.includes('Invalid status filter'))).toBe(true);
        });


        it('should return 404 if stationId does not exist', async () => {
            const response = await request(app)
                .get(`/api/v1/stations/99999/platforms`)
                .expect(404);
            expect(response.body.message).toBe('Station not found.');
        });
    });

    describe('GET /api/v1/platforms/:platformId', () => {
        let testPlatform;
        beforeEach(async () => {
            testPlatform = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'X1', status: 'AVAILABLE' });
        });

        it('should get platform details for a valid platformId', async () => {
            const response = await request(app)
                .get(`/api/v1/platforms/${testPlatform.platform_id}`)
                .expect(200);
            expect(response.body.success).toBe(true);
            expect(response.body.platform.platform_id).toBe(testPlatform.platform_id);
            expect(response.body.platform.platform_number).toBe('X1');
        });

        it('should return 404 if platformId does not exist', async () => {
            const response = await request(app)
                .get(`/api/v1/platforms/99999`)
                .expect(404);
            expect(response.body.message).toBe(`Platform with ID 99999 not found.`);
        });

        it('should return 400 for an invalid platformId format', async () => {
            const response = await request(app)
                .get(`/api/v1/platforms/abc`)
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'platformId' && e.message.includes('must be a positive integer'))).toBe(true);
        });
    });

    describe('PUT /api/v1/platforms/:platformId', () => {
        let platformToUpdate;
        beforeEach(async () => {
            platformToUpdate = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'Y1', status: 'AVAILABLE' });
        });

        it('should update an existing platform and return 200', async () => {
            const updatePayload = { platform_number: 'Y1-Mod', status: 'MAINTENANCE', current_train_id: testTrain1.train_id };
            const response = await request(app)
                .put(`/api/v1/platforms/${platformToUpdate.platform_id}`)
                .send(updatePayload)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.platform.platform_number).toBe(updatePayload.platform_number);
            expect(response.body.platform.status).toBe(updatePayload.status.toUpperCase());
            expect(response.body.platform.current_train_id).toBe(testTrain1.train_id);

            const dbRes = await db.query('SELECT * FROM Platform WHERE platform_id = $1', [platformToUpdate.platform_id]);
            expect(dbRes.rows[0].status).toBe(updatePayload.status.toUpperCase());
            expect(dbRes.rows[0].current_train_id).toBe(testTrain1.train_id);
        });
        
        it('should allow updating current_train_id to null', async () => {
            await platformService.updatePlatform(platformToUpdate.platform_id, { current_train_id: testTrain1.train_id, status: 'OCCUPIED' });
            
            const updatePayload = { current_train_id: null, status: 'AVAILABLE' };
            const response = await request(app)
                .put(`/api/v1/platforms/${platformToUpdate.platform_id}`)
                .send(updatePayload)
                .expect(200);

            expect(response.body.platform.current_train_id).toBeNull();
            expect(response.body.platform.status).toBe('AVAILABLE');
        });

        it('should return 404 if platformId to update does not exist', async () => {
            const response = await request(app)
                .put(`/api/v1/platforms/99999`)
                .send({ status: 'OCCUPIED' })
                .expect(404);
            expect(response.body.message).toBe(`Platform with ID 99999 not found.`);
        });

        it('should return 400 if no valid fields are provided for update', async () => {
            const response = await request(app)
                .put(`/api/v1/platforms/${platformToUpdate.platform_id}`)
                .send({})
                .expect(400);
            expect(response.body.errors.some(e => e.message.includes('At least one field'))).toBe(true);
        });

        it('should return 400 if updating with an invalid train_id', async () => {
            const updatePayload = { current_train_id: 99999 };
            const response = await request(app)
                .put(`/api/v1/platforms/${platformToUpdate.platform_id}`)
                .send(updatePayload)
                .expect(404);
            expect(response.body.message).toBe('Train not found.');
        });
    });

    describe('DELETE /api/v1/platforms/:platformId', () => {
        let platformToDelete;
        beforeEach(async () => {
            platformToDelete = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'Z1' });
        });

        it('should delete an existing platform and return 204', async () => {
            await request(app)
                .delete(`/api/v1/platforms/${platformToDelete.platform_id}`)
                .expect(204);

            const dbRes = await db.query('SELECT * FROM Platform WHERE platform_id = $1', [platformToDelete.platform_id]);
            expect(dbRes.rowCount).toBe(0);
        });

        it('should return 404 if platformId to delete does not exist', async () => {
            const response = await request(app)
                .delete(`/api/v1/platforms/99999`)
                .expect(404);
            expect(response.body.message).toBe(`Platform with ID 99999 not found.`);
        });
    });

    describe('POST /api/v1/platforms/:platformId/assign-train', () => {
        let availablePlatform;
        beforeEach(async () => {
            availablePlatform = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'A1', status: 'AVAILABLE' });
        });

        it('should assign a train to an available platform and return 200', async () => {
            const response = await request(app)
                .post(`/api/v1/platforms/${availablePlatform.platform_id}/assign-train`)
                .send({ train_id: testTrain1.train_id })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.platform.platform_id).toBe(availablePlatform.platform_id);
            expect(response.body.platform.current_train_id).toBe(testTrain1.train_id);
            expect(response.body.platform.status).toBe('OCCUPIED');

            const dbRes = await db.query('SELECT current_train_id, status FROM Platform WHERE platform_id = $1', [availablePlatform.platform_id]);
            expect(dbRes.rows[0].current_train_id).toBe(testTrain1.train_id);
            expect(dbRes.rows[0].status).toBe('OCCUPIED');
        });

        it('should return 409 if platform is not AVAILABLE', async () => {
            await platformService.updatePlatform(availablePlatform.platform_id, { status: 'MAINTENANCE' });
            const response = await request(app)
                .post(`/api/v1/platforms/${availablePlatform.platform_id}/assign-train`)
                .send({ train_id: testTrain1.train_id })
                .expect(409);
            expect(response.body.message).toContain('is not available');
        });

        it('should return 409 if platform is already OCCUPIED', async () => {
            await platformService.assignTrainToPlatform(availablePlatform.platform_id, testTrain2.train_id);
            const response = await request(app)
                .post(`/api/v1/platforms/${availablePlatform.platform_id}/assign-train`)
                .send({ train_id: testTrain1.train_id })
                .expect(409);
            expect(response.body.message).toContain('is already occupied');
        });

        it('should return 404 if platformId does not exist', async () => {
            const response = await request(app)
                .post(`/api/v1/platforms/99999/assign-train`)
                .send({ train_id: testTrain1.train_id })
                .expect(404);
            expect(response.body.message).toBe('Platform with ID 99999 not found.');
        });

        it('should return 404 if train_id in body does not exist', async () => {
            const response = await request(app)
                .post(`/api/v1/platforms/${availablePlatform.platform_id}/assign-train`)
                .send({ train_id: 99999 })
                .expect(404);
            expect(response.body.message).toBe('Train not found.');
        });

        it('should return 400 if train_id is missing in body', async () => {
            const response = await request(app)
                .post(`/api/v1/platforms/${availablePlatform.platform_id}/assign-train`)
                .send({})
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'train_id' && e.message.includes('required'))).toBe(true);
        });
    });

    describe('POST /api/v1/platforms/:platformId/release', () => {
        let occupiedPlatform;
        beforeEach(async () => {
            const platform = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'R1', status: 'AVAILABLE' });
            occupiedPlatform = await platformService.assignTrainToPlatform(platform.platform_id, testTrain1.train_id);
        });

        it('should release an occupied platform and return 200', async () => {
            expect(occupiedPlatform.status).toBe('OCCUPIED');
            expect(occupiedPlatform.current_train_id).toBe(testTrain1.train_id);

            const response = await request(app)
                .post(`/api/v1/platforms/${occupiedPlatform.platform_id}/release`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.platform.platform_id).toBe(occupiedPlatform.platform_id);
            expect(response.body.platform.current_train_id).toBeNull();
            expect(response.body.platform.status).toBe('AVAILABLE');

            const dbRes = await db.query('SELECT current_train_id, status FROM Platform WHERE platform_id = $1', [occupiedPlatform.platform_id]);
            expect(dbRes.rows[0].current_train_id).toBeNull();
            expect(dbRes.rows[0].status).toBe('AVAILABLE');
        });

        it('should still set to AVAILABLE if platform was not OCCUPIED (idempotent-like for status)', async () => {
            await platformService.updatePlatform(occupiedPlatform.platform_id, { status: 'MAINTENANCE', current_train_id: null });
            
            const response = await request(app)
                .post(`/api/v1/platforms/${occupiedPlatform.platform_id}/release`)
                .expect(200);
            expect(response.body.platform.status).toBe('AVAILABLE');
        });


        it('should return 404 if platformId to release does not exist', async () => {
            const response = await request(app)
                .post(`/api/v1/platforms/99999/release`)
                .expect(404);
            expect(response.body.message).toBe('Platform with ID 99999 not found.');
        });
    });
});
