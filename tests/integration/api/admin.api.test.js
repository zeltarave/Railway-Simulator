const request = require('supertest');
const path = require('path');

process.env.NODE_ENV = 'test';

const app = require('../../../src/app');
const db = require('../../../src/config/db.config');
const stationService = require('../../../src/services/station.service');
const trainService = require('../../../src/services/train.service');
const platformService = require('../../../src/services/platform.service');
const trainRouteService = require('../../../src/services/trainRoute.service');
const announcementService = require('../../../src/services/announcement.service');

// Funzione helper per pulire le tabelle del DB di test
const cleanDatabase = async () => {
    try {
        await db.query('DELETE FROM TrainRoute');
        await db.query('DELETE FROM Announcement');
        await db.query('DELETE FROM Platform');
        await db.query('DELETE FROM Train');
        await db.query('DELETE FROM Station');
        console.log('Test database cleaned for admin tests.');
    } catch (error) {
        console.error("Error cleaning database for Admin API tests:", error.message);
        throw error;
    }
};

describe('Admin API - Integration Tests (/api/v1/admin)', () => {
    let testStation1, testStation2;
    let testTrain1, testTrain2;
    let testPlatform1, testPlatform2;
    let testRouteStop1, testRouteStop2;

    beforeAll(async () => {
        if (!process.env.DB_DATABASE || !process.env.DB_DATABASE.endsWith('_test_db')) {
            throw new Error(`Running tests on a non-test database is forbidden! DB: ${process.env.DB_DATABASE}.`);
        }
        try {
            await db.query('SELECT 1 FROM Station LIMIT 1');
            await db.query('SELECT 1 FROM Train LIMIT 1');
            await db.query('SELECT 1 FROM Platform LIMIT 1');
            await db.query('SELECT 1 FROM TrainRoute LIMIT 1');
            await db.query('SELECT 1 FROM Announcement LIMIT 1');
        } catch (e) {
            console.error("ERROR: Test database or tables not set up correctly for Admin tests.", e.message);
            throw e;
        }
    });

    beforeEach(async () => {
        await cleanDatabase();
        testStation1 = await stationService.createStation({ name: 'Admin Stazione A', city: 'AdminCityA', country_code: 'IT' });
        testStation2 = await stationService.createStation({ name: 'Admin Stazione B', city: 'AdminCityB', country_code: 'IT' });
        testTrain1 = await trainService.createTrain({ train_number: 'ADM-TRN-01', type: 'Regionale Veloce', operator: 'AdminRail' });
        testTrain2 = await trainService.createTrain({ train_number: 'ADM-TRN-02', type: 'Intercity Notte', operator: 'AdminRail' });

        testPlatform1 = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: '1', status: 'AVAILABLE' });
        testPlatform2 = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: '2', status: 'AVAILABLE' });

        testRouteStop1 = await trainRouteService.addStopToTrainRoute(testTrain1.train_id, {
            station_id: testStation1.station_id,
            sequence_number: 1,
            scheduled_departure_time: '2025-12-20T10:00:00Z',
            platform_id: testPlatform1.platform_id
        });
        testRouteStop2 = await trainRouteService.addStopToTrainRoute(testTrain1.train_id, {
            station_id: testStation2.station_id,
            sequence_number: 2,
            scheduled_arrival_time: '2025-12-20T11:00:00Z',
            scheduled_departure_time: '2025-12-20T11:05:00Z',
        });
    });

    afterAll(async () => {
        await db.pool.end();
    });

    describe('POST /api/v1/admin/route-stops/:routeStopId/update-status', () => {
        it('should update train route stop status, times, and platform, and return 200', async () => {
            const updatePayload = {
                status: 'ARRIVED',
                actual_arrival_time: '2025-12-20T11:02:00Z',
                delay_arrival_minutes: 2,
                platform_id: testPlatform2.platform_id,
                notes: 'Arrivato in leggero ritardo al binario 2'
            };
            const response = await request(app)
                .post(`/api/v1/admin/route-stops/${testRouteStop2.route_stop_id}/update-status`)
                .send(updatePayload)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.stop.route_stop_id).toBe(testRouteStop2.route_stop_id);
            expect(response.body.stop.status).toBe(updatePayload.status);
            expect(response.body.stop.actual_arrival_time).toBe(new Date(updatePayload.actual_arrival_time).toISOString());
            expect(response.body.stop.delay_arrival_minutes).toBe(updatePayload.delay_arrival_minutes);
            expect(response.body.stop.platform_id).toBe(testPlatform2.platform_id);
            expect(response.body.stop.notes).toBe(updatePayload.notes);

            const dbRes = await db.query('SELECT * FROM TrainRoute WHERE route_stop_id = $1', [testRouteStop2.route_stop_id]);
            expect(dbRes.rows[0].status).toBe(updatePayload.status);
            expect(new Date(dbRes.rows[0].actual_arrival_time).toISOString()).toBe(new Date(updatePayload.actual_arrival_time).toISOString());
        });

        it('should return 404 if routeStopId does not exist', async () => {
            const response = await request(app)
                .post(`/api/v1/admin/route-stops/99999/update-status`)
                .send({ status: 'DELAYED' })
                .expect(404);
            expect(response.body.message).toBe('Train route stop with ID 99999 not found.');
        });

        it('should return 400 for invalid status value', async () => {
            const response = await request(app)
                .post(`/api/v1/admin/route-stops/${testRouteStop1.route_stop_id}/update-status`)
                .send({ status: 'NON_VALID_STATUS' })
                .expect(400);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(e => e.field === 'status' && e.message.includes('must be one of:'))).toBe(true);
        });

        it('should return 400 if no valid fields are provided for update', async () => {
            const response = await request(app)
                .post(`/api/v1/admin/route-stops/${testRouteStop1.route_stop_id}/update-status`)
                .send({})
                .expect(400);
             expect(response.body.errors.some(e => e.message.includes('At least one field'))).toBe(true);
        });
    });

    describe('POST /api/v1/admin/platforms/:platformId/assign-train', () => {
        it('should assign a train to an available platform via admin route and return 200', async () => {
            const response = await request(app)
                .post(`/api/v1/admin/platforms/${testPlatform1.platform_id}/assign-train`)
                .send({ train_id: testTrain2.train_id })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.platform.current_train_id).toBe(testTrain2.train_id);
            expect(response.body.platform.status).toBe('OCCUPIED');
        });

        it('should return 409 if platform is not AVAILABLE (due to status) for assignment via admin route', async () => {
            await platformService.updatePlatform(testPlatform1.platform_id, { status: 'MAINTENANCE' });

            const response = await request(app)
                .post(`/api/v1/admin/platforms/${testPlatform1.platform_id}/assign-train`)
                .send({ train_id: testTrain2.train_id })
                .expect(409);
            expect(response.body.message).toContain(`Platform ${testPlatform1.platform_number} (ID: ${testPlatform1.platform_id}) is not available. Current status: MAINTENANCE`);
        });

        it('should return 409 if platform is already OCCUPIED by another train', async () => {
            await platformService.assignTrainToPlatform(testPlatform1.platform_id, testTrain1.train_id);
            
            const response = await request(app)
                .post(`/api/v1/admin/platforms/${testPlatform1.platform_id}/assign-train`)
                .send({ train_id: testTrain2.train_id })
                .expect(409);
            expect(response.body.message).toContain(`Platform ${testPlatform1.platform_number} (ID: ${testPlatform1.platform_id}) is already occupied by train ID ${testTrain1.train_id}.`);
        });

        it('should return 404 if platformId does not exist for assignment', async () => {
            const response = await request(app)
                .post(`/api/v1/admin/platforms/99999/assign-train`)
                .send({ train_id: testTrain1.train_id })
                .expect(404);
            expect(response.body.message).toBe('Platform with ID 99999 not found.');
        });

        it('should return 404 if train_id for assignment does not exist via admin route', async () => {
            const response = await request(app)
                .post(`/api/v1/admin/platforms/${testPlatform1.platform_id}/assign-train`)
                .send({ train_id: 99999 })
                .expect(404);
            expect(response.body.message).toBe('Train not found.');
        });

        it('should return 400 if train_id is missing in body for assignment', async () => {
            const response = await request(app)
                .post(`/api/v1/admin/platforms/${testPlatform1.platform_id}/assign-train`)
                .send({})
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'train_id' && e.message.includes('required'))).toBe(true);
        });
    });

    describe('POST /api/v1/admin/platforms/:platformId/release', () => {
        beforeEach(async () => {
            await platformService.assignTrainToPlatform(testPlatform1.platform_id, testTrain1.train_id);
        });

        it('should release an occupied platform via admin route and return 200', async () => {
            const platformBeforeRelease = await platformService.getPlatformById(testPlatform1.platform_id);
            expect(platformBeforeRelease.status).toBe('OCCUPIED');

            const response = await request(app)
                .post(`/api/v1/admin/platforms/${testPlatform1.platform_id}/release`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.platform.current_train_id).toBeNull();
            expect(response.body.platform.status).toBe('AVAILABLE');
        });

        it('should still set to AVAILABLE if platform was not OCCUPIED (e.g., MAINTENANCE)', async () => {
            await platformService.updatePlatform(testPlatform1.platform_id, { status: 'MAINTENANCE', current_train_id: null });
            
            const response = await request(app)
                .post(`/api/v1/admin/platforms/${testPlatform1.platform_id}/release`)
                .expect(200);
            expect(response.body.platform.status).toBe('AVAILABLE');
            expect(response.body.platform.current_train_id).toBeNull();
        });

        it('should return 404 if platformId to release does not exist via admin route', async () => {
            const response = await request(app)
                .post(`/api/v1/admin/platforms/99999/release`)
                .expect(404);
            expect(response.body.message).toBe('Platform with ID 99999 not found.');
        });
    });

    describe('POST /api/v1/admin/announcements', () => {
        it('should create a new announcement via admin route and return 201', async () => {
            const announcementData = {
                message_content_it: 'Admin: Annuncio speciale di servizio.',
                message_type: 'SERVICE',
                station_id: testStation1.station_id,
                is_active: true
            };
            const response = await request(app)
                .post('/api/v1/admin/announcements')
                .send(announcementData)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.announcement).toHaveProperty('announcement_id');
            expect(response.body.announcement.message_content_it).toBe(announcementData.message_content_it);
            expect(response.body.announcement.message_type).toBe('SERVICE');

            const dbRes = await db.query('SELECT * FROM Announcement WHERE announcement_id = $1', [response.body.announcement.announcement_id]);
            expect(dbRes.rowCount).toBe(1);
        });

        it('should return 400 for missing message_content_it via admin route', async () => {
            const response = await request(app)
                .post('/api/v1/admin/announcements')
                .send({ message_type: 'ALERT' })
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'message_content_it' && e.message.includes('required'))).toBe(true);
        });
    });
});
