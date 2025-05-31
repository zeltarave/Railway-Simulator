const request = require('supertest');
const path = require('path');

process.env.NODE_ENV = 'test'; 

const app = require('../../../src/app');
const db = require('../../../src/config/db.config');
const stationService = require('../../../src/services/station.service');
const trainService = require('../../../src/services/train.service');
const platformService = require('../../../src/services/platform.service');
const trainRouteService = require('../../../src/services/trainRoute.service');

// Funzione helper per pulire le tabelle del DB di test
const cleanDatabase = async () => {
    try {
        await db.query('DELETE FROM TrainRoute');
        await db.query('DELETE FROM Platform');
        await db.query('DELETE FROM Announcement');
        await db.query('DELETE FROM Train');
        await db.query('DELETE FROM Station');
        console.log('Test database (TrainRoute and dependencies) cleaned.');
    } catch (error) {
        console.error("Error cleaning database for TrainRoute tests:", error.message);
        throw error;
    }
};

describe('TrainRoutes API - Integration Tests', () => {
    let testStation1, testStation2, testStation3;
    let testTrain1, testTrain2;
    let testPlatformS1_P1, testPlatformS1_P2, testPlatformS2_P1, testPlatformS2_P2;

    beforeAll(async () => {
        if (!process.env.DB_DATABASE || !process.env.DB_DATABASE.endsWith('_test_db')) {
            throw new Error(`Running tests on a non-test database is forbidden! DB: ${process.env.DB_DATABASE}`);
        }

        try {
            await db.query('SELECT 1 FROM Station LIMIT 1');
            await db.query('SELECT 1 FROM Train LIMIT 1');
            await db.query('SELECT 1 FROM TrainRoute LIMIT 1');
            await db.query('SELECT 1 FROM Platform LIMIT 1');
        } catch (e) {
            console.error("ERROR: Test database or tables (Station, Train, TrainRoute) not set up correctly.", e.message);
            throw e;
        }
    });

    beforeEach(async () => {
        await cleanDatabase();
        testStation1 = await stationService.createStation({ name: 'Milano Centrale Test', city: 'Milano', country_code: 'IT' });
        testStation2 = await stationService.createStation({ name: 'Roma Termini Test', city: 'Roma', country_code: 'IT' });
        testStation3 = await stationService.createStation({ name: 'Firenze Santa Maria Novella Test', city: 'Firenze', country_code: 'IT' });

        testTrain1 = await trainService.createTrain({ train_id: 'TRN01', type: 'Regionale', operator: 'TestItalia' });
        testTrain2 = await trainService.createTrain({ train_id: 'TRN02', type: 'Regionale', operator: 'TestItalia' });


        testPlatformS1_P1 = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'S1P1', status: 'AVAILABLE' });
        testPlatformS1_P2 = await platformService.createPlatform({ station_id: testStation1.station_id, platform_number: 'S1P2', status: 'AVAILABLE' });
        testPlatformS2_P1 = await platformService.createPlatform({ station_id: testStation2.station_id, platform_number: 'S2P1', status: 'AVAILABLE' });
        testPlatformS2_P2 = await platformService.createPlatform({ station_id: testStation2.station_id, platform_number: 'S2P2', status: 'AVAILABLE' });
    });

    afterAll(async () => {
        await db.pool.end();
    });

    describe('POST /api/v1/trains/:trainId/route-stops', () => {
        it('should add a new stop to a train route and return 201', async () => {
            const stopData = {
                from_station_id: testStation1.station_id,
                to_station_id: testStation2.station_id,
                sequence_number: 1,
                scheduled_departure_time: '2025-12-01T10:00:00Z',
                status: 'SCHEDULED'
            };
            const response = await request(app)
                .post(`/api/v1/trains/${testTrain1.train_id}/route-stops`)
                .send(stopData)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.stop).toHaveProperty('route_stop_id');
            expect(response.body.stop.train_id).toBe(testTrain1.train_id);
            expect(response.body.stop.from_station_id).toBe(stopData.from_station_id);
            expect(response.body.stop.to_station_id).toBe(stopData.to_station_id);
            expect(response.body.stop.sequence_number).toBe(stopData.sequence_number);

            const dbRes = await db.query('SELECT * FROM TrainRoute WHERE train_id = $1 AND sequence_number = $2', [testTrain1.train_id, stopData.sequence_number]);
            expect(dbRes.rowCount).toBe(1);
        });

        it('should return 400 for invalid stop data (e.g., missing to_station_id)', async () => {
            const invalidStopData = { sequence_number: 1 };
            const response = await request(app)
                .post(`/api/v1/trains/${testTrain1.train_id}/route-stops`)
                .send(invalidStopData)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'to_station_id' && err.message.includes('is required'))).toBe(true);
        });

        it('should return 404 if trainId does not exist', async () => {
            const stopData = { from_station_id: testStation1.station_id, to_station_id: testStation2.station_id, sequence_number: 1 };
            const response = await request(app)
                .post(`/api/v1/trains/99999/route-stops`)
                .send(stopData)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Train not found.');
        });

        it('should return 409 if sequence_number for that train already exists', async () => {
            const stopData1 = { from_station_id: testStation2.station_id, to_station_id: testStation1.station_id, sequence_number: 1, scheduled_departure_time: '2025-12-01T10:00:00Z' };
            await trainRouteService.addStopToTrainRoute(testTrain1.train_id, stopData1);

            const stopData2 = { from_station_id: testStation1.station_id, to_station_id: testStation2.station_id, sequence_number: 1, scheduled_arrival_time: '2025-12-01T11:00:00Z' };
            const response = await request(app)
                .post(`/api/v1/trains/${testTrain1.train_id}/route-stops`)
                .send(stopData2)
                .expect(409);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain(`sequence number ${stopData1.sequence_number} already exists`);
        });
    });

    describe('GET /api/v1/trains/:trainId/route-stops', () => {
        beforeEach(async () => {
            await trainRouteService.addStopToTrainRoute(testTrain1.train_id, { from_station_id: testStation1.station_id, to_station_id: testStation2.station_id, sequence_number: 1, status: 'DEPARTED' });
            await trainRouteService.addStopToTrainRoute(testTrain1.train_id, { from_station_id: testStation2.station_id, to_station_id: testStation3.station_id, sequence_number: 3, status: 'SCHEDULED' });
        });

        it('should return all route stops for a valid trainId', async () => {
            const response = await request(app)
                .get(`/api/v1/trains/${testTrain1.train_id}/route-stops`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.route_stops.length).toBe(2);
            expect(response.body.route_stops[0].train_id).toBe(testTrain1.train_id);
            expect(response.body.route_stops[0].status).toBe('DEPARTED');
            expect(response.body.route_stops[1].train_id).toBe(testTrain1.train_id);
            expect(response.body.route_stops[1].status).toBe('SCHEDULED');
            expect(response.body.count).toBe(2);
            expect(response.body.route_stops[0].sequence_number).toBe(1);
            expect(response.body.route_stops[1].sequence_number).toBe(3);
        });

        it('should return an empty array if train exists but has no stops', async () => {
            const newTrain = await trainService.createTrain({ train_id: 'TRN03', type: 'Test' });
            const response = await request(app)
                .get(`/api/v1/trains/${newTrain.train_id}/route-stops`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.route_stops).toEqual([]);
            expect(response.body.count).toBe(0);
        });

        it('should return 404 if trainId does not exist', async () => {
            const response = await request(app)
                .get(`/api/v1/trains/99999/route-stops`)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Train not found.');
        });

        it('should respect sorting parameters (e.g., sortBy=status, order=DESC)', async () => {
            const response = await request(app)
                .get(`/api/v1/trains/${testTrain1.train_id}/route-stops?sortBy=status&order=DESC`)
                .expect(200);

            expect(response.body.route_stops.length).toBe(2);

            expect(response.body.route_stops[0].status).toBe('DEPARTED');
            expect(response.body.route_stops[1].status).toBe('SCHEDULED');
        });
    });

    describe('PUT /api/v1/route-stops/:routeStopId', () => {
        let testStop;
        beforeEach(async () => {
            testStop = await trainRouteService.addStopToTrainRoute(testTrain1.train_id, {
                from_station_id: testStation1.station_id,
                to_station_id: testStation2.station_id,
                sequence_number: 1,
                status: 'SCHEDULED',
                scheduled_arrival_time: '2025-12-01T09:00:00Z'
            });
        });

        it('should update an existing train route stop and return 200', async () => {
            const updatePayload = {
                status: 'ARRIVED',
                actual_arrival_time: '2025-12-01T09:05:00Z',
                delay_arrival_minutes: 5
            };
            const response = await request(app)
                .put(`/api/v1/route-stops/${testStop.route_stop_id}`)
                .send(updatePayload)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.stop.status).toBe(updatePayload.status);
            expect(response.body.stop.actual_arrival_time).toBe(new Date(updatePayload.actual_arrival_time).toISOString());
            expect(response.body.stop.delay_arrival_minutes).toBe(updatePayload.delay_arrival_minutes);

            const dbRes = await db.query('SELECT * FROM TrainRoute WHERE route_stop_id = $1', [testStop.route_stop_id]);
            expect(dbRes.rows[0].status).toBe(updatePayload.status);
        });

        it('should return 404 if routeStopId does not exist', async () => {
            const updatePayload = { status: 'DELAYED' };
            const response = await request(app)
                .put(`/api/v1/route-stops/99999`)
                .send(updatePayload)
                .expect(404);

            expect(response.body.success).toBe(false);

            expect(response.body.message).toMatch('Train route stop with ID 99999 not found');
        });

        it('should return 400 for invalid update data (e.g., invalid status)', async () => {
            const invalidUpdatePayload = { status: 'INVALID_STATUS' };
            const response = await request(app)
                .put(`/api/v1/route-stops/${testStop.route_stop_id}`)
                .send(invalidUpdatePayload)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'status' && err.message.includes('must be one of:'))).toBe(true);
        });

         it('should return 400 if no fields are provided for update', async () => {
            const response = await request(app)
                .put(`/api/v1/route-stops/${testStop.route_stop_id}`)
                .send({})
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.message.includes('At least one field must be provided for update'))).toBe(true);
        });
    });

    describe('DELETE /api/v1/route-stops/:routeStopId', () => {
        let stopToDelete;
        beforeEach(async () => {
            stopToDelete = await trainRouteService.addStopToTrainRoute(testTrain1.train_id, {
                from_station_id: testStation1.station_id,
                to_station_id: testStation2.station_id,
                sequence_number: 1,
                status: 'SCHEDULED'
            });
        });

        it('should delete an existing train route stop and return 204', async () => {
            await request(app)
                .delete(`/api/v1/route-stops/${stopToDelete.route_stop_id}`)
                .expect(204);

            const dbRes = await db.query('SELECT * FROM TrainRoute WHERE route_stop_id = $1', [stopToDelete.route_stop_id]);
            expect(dbRes.rowCount).toBe(0);
        });

        it('should return 404 if routeStopId to delete does not exist', async () => {
            const response = await request(app)
                .delete(`/api/v1/route-stops/99999`)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Train route stop with ID 99999 not found.');
        });

        it('should return 400 for an invalid routeStopId format', async () => {
            const invalidId = 'abc';
            const response = await request(app)
                .delete(`/api/v1/route-stops/${invalidId}`)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'routeStopId' && err.message.includes('must be a positive integer'))).toBe(true);
        });
    });


    describe('POST /api/v1/route-stops/:routeStopId/assign-best-platform', () => {
        let stopToAssignPlatform;
        beforeEach(async () => {
            stopToAssignPlatform = await trainRouteService.addStopToTrainRoute(testTrain1.train_id, {
                from_station_id: testStation1.station_id,
                to_station_id: testStation2.station_id,
                sequence_number: 3,
                platform_id: null
            });
        });

        it('should assign an available platform and return 200 with updated stop', async () => {

            const response = await request(app)
                .post(`/api/v1/route-stops/${stopToAssignPlatform.route_stop_id}/assign-best-platform`)
                .send() 
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.stop.route_stop_id).toBe(stopToAssignPlatform.route_stop_id);
            expect(response.body.stop.platform_id).not.toBeNull();
            
            const availablePlatformIdsInStation2 = [testPlatformS2_P1.platform_id, testPlatformS2_P2.platform_id];
            expect(availablePlatformIdsInStation2).toContain(response.body.stop.platform_id);
            expect(response.body.message).toContain('Miglior binario calcolato e assegnato');

            const dbRes = await db.query('SELECT platform_id FROM TrainRoute WHERE route_stop_id = $1', [stopToAssignPlatform.route_stop_id]);
            expect(dbRes.rows[0].platform_id).toBe(response.body.stop.platform_id);
        });

        it('should return 409 if no platform is available at the target station', async () => {
            await platformService.updatePlatform(testPlatformS2_P1.platform_id, { status: 'OCCUPIED', current_train_id: testTrain2.train_id }); 
            await platformService.updatePlatform(testPlatformS2_P2.platform_id, { status: 'MAINTENANCE' });

            const response = await request(app)
                .post(`/api/v1/route-stops/${stopToAssignPlatform.route_stop_id}/assign-best-platform`)
                .send()
                .expect(409);
            
            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe(`No available platform at station ${stopToAssignPlatform.to_station_id} for route stop ${stopToAssignPlatform.route_stop_id}.`);
        });

        it('should return 404 if routeStopId does not exist', async () => {
            const response = await request(app)
                .post(`/api/v1/route-stops/99999/assign-best-platform`)
                .send()
                .expect(404);
            expect(response.body.message).toBe('Train route stop with ID 99999 not found.');
        });
    });
});
