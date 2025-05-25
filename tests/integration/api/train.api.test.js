const request = require('supertest');
const path = require('path');

process.env.NODE_ENV = 'test';

const app = require('../../../src/app');
const db = require('../../../src/config/db.config');
const trainService = require('../../../src/services/train.service');

// Funzione helper per pulire le tabelle del DB di test
const cleanDatabase = async () => {
    try {
        await db.query('DELETE FROM TrainRoute');
        await db.query('DELETE FROM Train');
        console.log('Test database (Train table) cleaned successfully.');
    } catch (error) {
        console.error("Error cleaning Train table for tests:", error.message);
        console.error("Make sure the table 'Train' (or 'train') exists in your test database.");
        throw error;
    }
};

describe('Trains API - Integration Tests (/api/v1/trains)', () => {
    beforeAll(async () => {
        if (!process.env.DB_DATABASE || !process.env.DB_DATABASE.endsWith('_test_db')) {
            throw new Error(`Running tests on a non-test database is forbidden! Current DB: ${process.env.DB_DATABASE}. Ensure DB_DATABASE in .env.test ends with '_test_db'.`);
        }
        try {
            await db.query('SELECT 1 FROM Train LIMIT 1');
        } catch (e) {
            console.error("ERROR: Test database or 'Train' table not set up correctly.", e.message);
            console.error("Please ensure your test database is created and the 'Train' table exists (likely as 'train').");
            throw e;
        }
    });

    beforeEach(async () => {
        await cleanDatabase();
    });

    afterAll(async () => {
        await db.pool.end();
    });

    describe('POST /api/v1/trains', () => {
        it('should create a new train with valid data and return 201', async () => {
            const newTrain = { train_number: 'FR9550', type: 'Frecciarossa', operator: 'Trenitalia', last_position: 'A1' };
            const response = await request(app)
                .post('/api/v1/trains')
                .send(newTrain)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.train).toHaveProperty('train_id');
            expect(response.body.train.train_number).toBe(newTrain.train_number);
            expect(response.body.train.type).toBe(newTrain.type);
            expect(response.body.train.operator).toBe(newTrain.operator);
            expect(response.body.train.last_position).toBe(newTrain.last_position);

            const dbRes = await db.query('SELECT * FROM Train WHERE train_number = $1', [newTrain.train_number]);
            expect(dbRes.rowCount).toBe(1);
            expect(dbRes.rows[0].type).toBe(newTrain.type);
        });

        it('should return 400 for missing required fields (e.g., train_number)', async () => {
            const invalidTrain = { type: 'Intercity' };
            const response = await request(app)
                .post('/api/v1/trains')
                .send(invalidTrain)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors).toBeInstanceOf(Array);
            expect(response.body.errors.some(err => err.field === 'train_number' && err.message.includes('Train number is required'))).toBe(true);
        });

        it('should return 409 if train_number already exists', async () => {
            const trainData = { train_number: 'IC605', type: 'Intercity', operator: 'Trenitalia', last_position: 'B2' };
            await trainService.createTrain(trainData);

            const response = await request(app)
                .post('/api/v1/trains')
                .send(trainData)
                .expect(409);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain(`Train with number "${trainData.train_number}" already exists.`);
        });
    });

    describe('GET /api/v1/trains', () => {
        it('should return an empty array and totalTrains 0 if no trains exist', async () => {
            const response = await request(app)
                .get('/api/v1/trains')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.trains).toEqual([]);
            expect(response.body.totalTrains).toBe(0);
        });

        it('should return a list of trains with default pagination and sorting (by train_number ASC)', async () => {
            await trainService.createTrain({ train_number: 'REG2000', type: 'Regionale', operator: 'TI' });
            await trainService.createTrain({ train_number: 'IC500', type: 'Intercity', operator: 'TI' });
            await trainService.createTrain({ train_number: 'FR1000', type: 'Frecciarossa', operator: 'TI' });

            const response = await request(app)
                .get('/api/v1/trains')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.trains.length).toBe(3);
            expect(response.body.totalTrains).toBe(3);
            expect(response.body.trains[0].train_number).toBe('FR1000');
            expect(response.body.trains[1].train_number).toBe('IC500');
            expect(response.body.trains[2].train_number).toBe('REG2000');
        });

        it('should respect pagination (limit, offset) and sorting (sortBy, order) parameters', async () => {
            await trainService.createTrain({ train_number: 'T03', type: 'TypeA', operator: 'OpZ' });
            await trainService.createTrain({ train_number: 'T01', type: 'TypeB', operator: 'OpX' });
            await trainService.createTrain({ train_number: 'T02', type: 'TypeC', operator: 'OpY' });

            const response = await request(app)
                .get('/api/v1/trains?limit=1&offset=1&sortBy=type&order=ASC')
                .expect(200);

            expect(response.body.trains.length).toBe(1);
            expect(response.body.totalTrains).toBe(3);
            expect(response.body.trains[0].train_number).toBe('T01');
        });

        it('should use default sorting if sortBy is invalid (service handles defaulting)', async () => {
            await trainService.createTrain({ train_number: 'B100', type: 'Regionale' });
            await trainService.createTrain({ train_number: 'A200', type: 'Intercity' });

            const response = await request(app)
                .get('/api/v1/trains?sortBy=invalidColumn&order=ASC')
                .expect(200);

            expect(response.body.trains[0].train_number).toBe('A200');
            expect(response.body.trains[1].train_number).toBe('B100');
        });
    });

    describe('GET /api/v1/trains/:trainId', () => {
        let testTrain;
        beforeEach(async () => {
            testTrain = await trainService.createTrain({ train_number: 'ES900', type: 'Eurostar', operator: 'Trenitalia' });
        });

        it('should return train details for a valid ID', async () => {
            const response = await request(app)
                .get(`/api/v1/trains/${testTrain.train_id}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.train.train_number).toBe(testTrain.train_number);
        });

        it('should return 404 if train ID does not exist', async () => {
            const nonExistentId = 99999;
            const response = await request(app)
                .get(`/api/v1/trains/${nonExistentId}`)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Train not found.');
        });

        it('should return 400 for an invalid train ID format', async () => {
            const invalidId = 'abc';
            const response = await request(app)
                .get(`/api/v1/trains/${invalidId}`)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'trainId' && err.message.includes('must be a positive integer'))).toBe(true);
        });
    });

    describe('PUT /api/v1/trains/:trainId', () => {
        let trainToUpdate;
        beforeEach(async () => {
            trainToUpdate = await trainService.createTrain({ train_number: 'UPDT01', type: 'OldType', operator: 'OldOp' });
        });

        it('should update an existing train with valid data and return 200', async () => {
            const updatePayload = { train_number: 'UPDT01-MOD', type: 'NewType' };
            const response = await request(app)
                .put(`/api/v1/trains/${trainToUpdate.train_id}`)
                .send(updatePayload)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.train.train_number).toBe(updatePayload.train_number);
            expect(response.body.train.type).toBe(updatePayload.type);
            expect(response.body.train.operator).toBe(trainToUpdate.operator);

            const dbRes = await db.query('SELECT * FROM Train WHERE train_id = $1', [trainToUpdate.train_id]);
            expect(dbRes.rows[0].train_number).toBe(updatePayload.train_number);
        });

        it('should return 404 if train ID to update does not exist', async () => {
            const nonExistentId = 99999;
            const updatePayload = { train_number: 'NO-UPDATE' };
            const response = await request(app)
                .put(`/api/v1/trains/${nonExistentId}`)
                .send(updatePayload)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Train not found.');
        });

        it('should return 400 for invalid update data (e.g., train_number empty if provided)', async () => {
            const invalidUpdatePayload = { train_number: '' };
            const response = await request(app)
                .put(`/api/v1/trains/${trainToUpdate.train_id}`)
                .send(invalidUpdatePayload)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'train_number' && err.message.includes('cannot be empty if provided'))).toBe(true);
        });

        it('should return 409 if updated train_number conflicts with another existing train', async () => {
            const otherTrain = await trainService.createTrain({ train_number: 'CONFLICT01', type: 'ConflictType' });
            const updatePayload = { train_number: otherTrain.train_number };

            const response = await request(app)
                .put(`/api/v1/trains/${trainToUpdate.train_id}`)
                .send(updatePayload)
                .expect(409);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain(`Train number "${otherTrain.train_number}" already exists.`);
        });
    });

    describe('DELETE /api/v1/trains/:trainId', () => {
        let trainToDelete;
        beforeEach(async () => {
            trainToDelete = await trainService.createTrain({ train_number: 'DEL007', type: 'ToDelete', operator: 'TestOp' });
        });

        it('should delete an existing train and return 204', async () => {
            await request(app)
                .delete(`/api/v1/trains/${trainToDelete.train_id}`)
                .expect(204);

            const dbRes = await db.query('SELECT * FROM Train WHERE train_id = $1', [trainToDelete.train_id]);
            expect(dbRes.rowCount).toBe(0);
        });

        it('should return 404 if train ID to delete does not exist', async () => {
            const nonExistentId = 99999;
            const response = await request(app)
                .delete(`/api/v1/trains/${nonExistentId}`)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Train not found.');
        });

        it('should return 400 for an invalid train ID format for delete', async () => {
            const invalidId = 'xyz';
            const response = await request(app)
                .delete(`/api/v1/trains/${invalidId}`)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'trainId' && err.message.includes('must be a positive integer'))).toBe(true);
        });
    });
});
