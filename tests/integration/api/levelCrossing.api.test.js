const request = require('supertest');
const path = require('path');

process.env.NODE_ENV = 'test';

const app = require('../../../src/app');
const db = require('../../../src/config/db.config');
const levelCrossingService = require('../../../src/services/levelCrossing.service'); 

// Funzione helper per pulire le tabelle del DB di test
const cleanDatabase = async () => {
    try {
        await db.query('DELETE FROM LevelCrossings');
        console.log('Test database (LevelCrossings table) cleaned.');
    } catch (error) {
        console.error("Error cleaning database for LevelCrossing tests:", error.message);
        throw error;
    }
};

describe('LevelCrossings API - Integration Tests (/api/v1/level-crossings)', () => {
    beforeAll(async () => {
        if (!process.env.DB_DATABASE || !process.env.DB_DATABASE.endsWith('_test_db')) {
            throw new Error(`Running tests on a non-test database is forbidden! DB: ${process.env.DB_DATABASE}. Ensure DB_DATABASE in .env.test ends with '_test_db'.`);
        }
        try {
            await db.query('SELECT 1 FROM LevelCrossings LIMIT 1');
        } catch (e) {
            console.error("ERROR: Test database or 'LevelCrossings' table not set up correctly.", e.message);
            console.error("Please ensure your test database is created and the 'LevelCrossings' table exists (likely as 'levelcrossings').");
            throw e;
        }
    });

    beforeEach(async () => {
        await cleanDatabase();
    });

    afterAll(async () => {
        await db.pool.end();
    });

    describe('POST /api/v1/level-crossings', () => {
        it('should create a new level crossing with valid data and return 201', async () => {
            const newLcData = {
                name: 'PL Via Roma Km 123',
                description: 'Passaggio a livello automatico con semibarriere.',
                current_status: 'OPEN'
            };
            const response = await request(app)
                .post('/api/v1/level-crossings')
                .send(newLcData)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.levelCrossing).toHaveProperty('level_crossing_id');
            expect(response.body.levelCrossing.name).toBe(newLcData.name);
            expect(response.body.levelCrossing.current_status).toBe(newLcData.current_status.toUpperCase());

            const dbRes = await db.query('SELECT * FROM LevelCrossings WHERE name = $1', [newLcData.name]);
            expect(dbRes.rowCount).toBe(1);
            expect(dbRes.rows[0].description).toBe(newLcData.description);
        });

        it('should create a level crossing with default status OPEN if not provided', async () => {
            const newLcData = { name: 'PL Default Status', description: 'Test default' };
            const response = await request(app)
                .post('/api/v1/level-crossings')
                .send(newLcData)
                .expect(201);
            
            expect(response.body.levelCrossing.current_status).toBe('OPEN');
        });

        it('should return 400 for missing required name', async () => {
            const invalidData = { description: 'Manca il nome' };
            const response = await request(app)
                .post('/api/v1/level-crossings')
                .send(invalidData)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'name' && err.message.includes('is required'))).toBe(true);
        });

        it('should return 400 for invalid current_status value', async () => {
            const invalidData = { name: 'PL Stato Errato', current_status: 'BROKEN' };
            const response = await request(app)
                .post('/api/v1/level-crossings')
                .send(invalidData)
                .expect(400);
            expect(response.body.errors.some(err => err.field === 'current_status' && err.message.includes('must be one of:'))).toBe(true);
        });

        it('should return 409 if level crossing name already exists', async () => {
            const lcData = { name: 'PL Duplicato', current_status: 'CLOSED' };
            await levelCrossingService.createLevelCrossing(lcData);

            const response = await request(app)
                .post('/api/v1/level-crossings')
                .send(lcData)
                .expect(409);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain(`Level crossing with name "${lcData.name}" already exists.`);
        });
    });

    describe('GET /api/v1/level-crossings', () => {
        let lcOpen, lcClosed, lcOutOfOrder;
        beforeEach(async () => {
            lcOpen = await levelCrossingService.createLevelCrossing({ name: 'PL Aperto', current_status: 'OPEN' });
            lcClosed = await levelCrossingService.createLevelCrossing({ name: 'PL Chiuso', current_status: 'CLOSED' });
            lcOutOfOrder = await levelCrossingService.createLevelCrossing({ name: 'PL Guasto', current_status: 'OUT_OF_ORDER' });
        });

        it('should return a list of all level crossings with default pagination', async () => {
            const response = await request(app)
                .get('/api/v1/level-crossings')
                .expect(200);
            expect(response.body.success).toBe(true);
            expect(response.body.levelCrossings.length).toBe(3);
            expect(response.body.totalLevelCrossings).toBe(3);
            expect(response.body.levelCrossings[0].name).toBe(lcOpen.name);
            expect(response.body.levelCrossings[1].name).toBe(lcClosed.name);
            expect(response.body.levelCrossings[2].name).toBe(lcOutOfOrder.name);
        });

        it('should filter by status', async () => {
            const response = await request(app)
                .get('/api/v1/level-crossings?status=CLOSED')
                .expect(200);
            expect(response.body.levelCrossings.length).toBe(1);
            expect(response.body.levelCrossings[0].level_crossing_id).toBe(lcClosed.level_crossing_id);
            expect(response.body.levelCrossings[0].current_status).toBe('CLOSED');
        });

        it('should respect pagination (limit, offset) and sorting (sortBy, order)', async () => {
            const response = await request(app)
                .get('/api/v1/level-crossings?limit=1&offset=1&sortBy=current_status&order=DESC')
                .expect(200);
            
            expect(response.body.levelCrossings.length).toBe(1);
            expect(response.body.totalLevelCrossings).toBe(3);
            expect(response.body.levelCrossings[0].current_status).toBe('CLOSED');
        });

        it('should return 400 if status filter is invalid', async () => {
            const response = await request(app)
                .get('/api/v1/level-crossings?status=INVALID_STATUS')
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'status' && e.message.includes('Invalid status filter'))).toBe(true);
        });
    });

    describe('GET /api/v1/level-crossings/:lcId', () => {
        let testLc;
        beforeEach(async () => {
            testLc = await levelCrossingService.createLevelCrossing({ name: 'PL Dettaglio', description: 'Per test GET by ID' });
        });

        it('should return level crossing details for a valid lcId', async () => {
            const response = await request(app)
                .get(`/api/v1/level-crossings/${testLc.level_crossing_id}`)
                .expect(200);
            expect(response.body.success).toBe(true);
            expect(response.body.levelCrossing.level_crossing_id).toBe(testLc.level_crossing_id);
            expect(response.body.levelCrossing.name).toBe(testLc.name);
        });

        it('should return 404 if lcId does not exist', async () => {
            const response = await request(app)
                .get(`/api/v1/level-crossings/99999`)
                .expect(404);
            expect(response.body.message).toBe('Level crossing with ID 99999 not found.');
        });

        it('should return 400 for an invalid lcId format', async () => {
            const response = await request(app)
                .get(`/api/v1/level-crossings/abc`)
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'lcId' && e.message.includes('must be a positive integer'))).toBe(true);
        });
    });

    describe('PUT /api/v1/level-crossings/:lcId', () => {
        let lcToUpdate;
        beforeEach(async () => {
            lcToUpdate = await levelCrossingService.createLevelCrossing({ name: 'PL Originale', current_status: 'OPEN', description: 'Da aggiornare' });
        });

        it('should update an existing level crossing and return 200', async () => {
            const updatePayload = {
                name: 'PL Aggiornato Via Stazione',
                description: 'Descrizione aggiornata.',
                current_status: 'CLOSED'
            };
            const response = await request(app)
                .put(`/api/v1/level-crossings/${lcToUpdate.level_crossing_id}`)
                .send(updatePayload)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.levelCrossing.name).toBe(updatePayload.name);
            expect(response.body.levelCrossing.description).toBe(updatePayload.description);
            expect(response.body.levelCrossing.current_status).toBe(updatePayload.current_status.toUpperCase());
            expect(response.body.levelCrossing.last_status_change_at).not.toBe(lcToUpdate.last_status_change_at);

            const dbRes = await db.query('SELECT * FROM LevelCrossings WHERE level_crossing_id = $1', [lcToUpdate.level_crossing_id]);
            expect(dbRes.rows[0].name).toBe(updatePayload.name);
            expect(dbRes.rows[0].current_status).toBe(updatePayload.current_status.toUpperCase());
        });

        it('should return 404 if lcId to update does not exist', async () => {
            const response = await request(app)
                .put(`/api/v1/level-crossings/99999`)
                .send({ name: 'Non importa' })
                .expect(404);
            expect(response.body.message).toBe('Level crossing with ID 99999 not found.');
        });

        it('should return 400 for invalid update data (e.g., invalid status)', async () => {
            const response = await request(app)
                .put(`/api/v1/level-crossings/${lcToUpdate.level_crossing_id}`)
                .send({ current_status: 'BROKEN_STATUS' })
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'current_status')).toBe(true);
        });
        
        it('should return 400 if no valid fields are provided for update', async () => {
            const response = await request(app)
                .put(`/api/v1/level-crossings/${lcToUpdate.level_crossing_id}`)
                .send({})
                .expect(400);
            expect(response.body.errors.some(e => e.message.includes('At least one field'))).toBe(true);
        });

        it('should return 409 if updated name conflicts with another existing level crossing', async () => {
            const otherLc = await levelCrossingService.createLevelCrossing({ name: 'PL Conflitto', current_status: 'OPEN' });
            const updatePayload = { name: otherLc.name };

            const response = await request(app)
                .put(`/api/v1/level-crossings/${lcToUpdate.level_crossing_id}`)
                .send(updatePayload)
                .expect(409);
            expect(response.body.message).toContain(`Level crossing name "${otherLc.name}" already exists.`);
        });
    });

    describe('DELETE /api/v1/level-crossings/:lcId', () => {
        let lcToDelete;
        beforeEach(async () => {
            lcToDelete = await levelCrossingService.createLevelCrossing({ name: 'PL Da Eliminare' });
        });

        it('should delete an existing level crossing and return 204', async () => {
            await request(app)
                .delete(`/api/v1/level-crossings/${lcToDelete.level_crossing_id}`)
                .expect(204);

            const dbRes = await db.query('SELECT * FROM LevelCrossings WHERE level_crossing_id = $1', [lcToDelete.level_crossing_id]);
            expect(dbRes.rowCount).toBe(0);
        });

        it('should return 404 if lcId to delete does not exist', async () => {
            const response = await request(app)
                .delete(`/api/v1/level-crossings/99999`)
                .expect(404);
            expect(response.body.message).toBe('Level crossing with ID 99999 not found.');
        });
    });
});
