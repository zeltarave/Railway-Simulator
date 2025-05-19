const request = require('supertest');
const path = require('path');

process.env.NODE_ENV = 'test';

const app = require('../../../src/app');
const db = require('../../../src/config/db.config');
const stationService = require('../../../src/services/station.service');
const announcementService = require('../../../src/services/announcement.service');

// Funzione helper per pulire le tabelle del DB di test
const cleanDatabase = async () => {
    try {
        await db.query('DELETE FROM Announcement');
        await db.query('DELETE FROM TrainRoute');
        await db.query('DELETE FROM Platform');
        await db.query('DELETE FROM Station');
        console.log('Test database (Announcement and dependencies) cleaned.');
    } catch (error) {
        console.error("Error cleaning database for Announcement tests:", error.message);
        throw error;
    }
};

describe('Announcements API - Integration Tests (/api/v1/announcements)', () => {
    let testStation1;

    beforeAll(async () => {
        if (!process.env.DB_DATABASE || !process.env.DB_DATABASE.endsWith('_test_db')) {
            throw new Error(`Running tests on a non-test database is forbidden! DB: ${process.env.DB_DATABASE}. Ensure DB_DATABASE in .env.test ends with '_test_db'.`);
        }
        try {
            await db.query('SELECT 1 FROM Station LIMIT 1');
            await db.query('SELECT 1 FROM Announcement LIMIT 1');
        } catch (e) {
            console.error("ERROR: Test database or tables (Station, Announcement) not set up correctly.", e.message);
            throw e;
        }
    });

    beforeEach(async () => {
        await cleanDatabase();
        testStation1 = await stationService.createStation({ name: 'Stazione Annunci Test', city: 'AnnouncementCity', country_code: 'IT' });
    });

    afterAll(async () => {
        await db.pool.end();
    });

    describe('POST /api/v1/announcements', () => {
        it('should create a new general announcement with valid data and return 201', async () => {
            const newAnnouncement = {
                message_content_it: 'Chiusura temporanea biglietteria dalle 14 alle 15.',
                message_type: 'INFO',
                is_active: true,
                valid_from: new Date().toISOString(),
            };
            const response = await request(app)
                .post('/api/v1/announcements')
                .send(newAnnouncement)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.announcement).toHaveProperty('announcement_id');
            expect(response.body.announcement.message_content_it).toBe(newAnnouncement.message_content_it);
            expect(response.body.announcement.message_type).toBe(newAnnouncement.message_type.toUpperCase());
            expect(response.body.announcement.station_id).toBeNull();

            const dbRes = await db.query('SELECT * FROM Announcement WHERE announcement_id = $1', [response.body.announcement.announcement_id]);
            expect(dbRes.rowCount).toBe(1);
        });

        it('should create a station-specific announcement and return 201', async () => {
            const stationSpecificAnnouncement = {
                message_content_it: `Lavori in corso al binario 5 della stazione ${testStation1.name}.`,
                station_id: testStation1.station_id,
                message_type: 'WARNING',
            };
            const response = await request(app)
                .post('/api/v1/announcements')
                .send(stationSpecificAnnouncement)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.announcement.station_id).toBe(testStation1.station_id);
            expect(response.body.announcement.message_type).toBe(stationSpecificAnnouncement.message_type.toUpperCase());
        });

        it('should return 400 for missing required message_content_it', async () => {
            const invalidAnnouncement = { message_type: 'INFO' };
            const response = await request(app)
                .post('/api/v1/announcements')
                .send(invalidAnnouncement)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Validation failed.');
            expect(response.body.errors.some(err => err.field === 'message_content_it' && err.message.includes('is required'))).toBe(true);
        });

        it('should return 400 for invalid message_type', async () => {
            const invalidAnnouncement = { message_content_it: 'Test', message_type: 'INVALIDO' };
            const response = await request(app)
                .post('/api/v1/announcements')
                .send(invalidAnnouncement)
                .expect(400);
            expect(response.body.errors.some(err => err.field === 'message_type' && err.message.includes('must be one of:'))).toBe(true);
        });

        it('should return 404 if a non-existent station_id is provided', async () => {
            const announcementWithInvalidStation = {
                message_content_it: 'Test per stazione non esistente',
                station_id: 99999,
            };
            const response = await request(app)
                .post('/api/v1/announcements')
                .send(announcementWithInvalidStation)
                .expect(404);
            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Station not found.');
        });
    });

    describe('GET /api/v1/announcements', () => {
        let ann1, ann2, ann3_station1_active_now, ann4_station1_inactive;
        beforeEach(async () => {
            ann1 = await announcementService.createAnnouncement({ message_content_it: 'Generale Attivo', is_active: true, message_type: 'INFO' });
            ann2 = await announcementService.createAnnouncement({ message_content_it: 'Generale Inattivo', is_active: false, message_type: 'SERVICE' });
            const now = new Date();
            const past = new Date(now.getTime() - (2 * 24 * 60 * 60 * 1000));
            const future = new Date(now.getTime() + (2 * 24 * 60 * 60 * 1000));
            ann3_station1_active_now = await announcementService.createAnnouncement({
                message_content_it: 'Stazione 1 Attivo Ora',
                station_id: testStation1.station_id,
                is_active: true,
                message_type: 'UPDATE',
                valid_from: past.toISOString(),
                valid_until: future.toISOString()
            });
            ann4_station1_inactive = await announcementService.createAnnouncement({
                message_content_it: 'Stazione 1 Inattivo',
                station_id: testStation1.station_id,
                is_active: false,
                message_type: 'CANCELLATION'
            });
        });

        it('should return a list of all announcements with default pagination', async () => {
            const response = await request(app)
                .get('/api/v1/announcements')
                .expect(200);
            expect(response.body.success).toBe(true);
            expect(response.body.announcements.length).toBe(4);
            expect(response.body.totalAnnouncements).toBe(4);
        });

        it('should filter by station_id', async () => {
            const response = await request(app)
                .get(`/api/v1/announcements?station_id=${testStation1.station_id}`)
                .expect(200);
            expect(response.body.announcements.length).toBe(2);
            expect(response.body.announcements.every(a => a.station_id === testStation1.station_id)).toBe(true);
        });

        it('should filter by is_active=true', async () => {
            const response = await request(app)
                .get('/api/v1/announcements?is_active=true')
                .expect(200);
            expect(response.body.announcements.length).toBe(2);
            expect(response.body.announcements.every(a => a.is_active === true)).toBe(true);
        });

        it('should filter by message_type', async () => {
            const response = await request(app)
                .get('/api/v1/announcements?message_type=INFO')
                .expect(200);
            expect(response.body.announcements.length).toBe(1);
            expect(response.body.announcements[0].announcement_id).toBe(ann1.announcement_id);
        });

        it('should filter by active_now=true', async () => {
            const response = await request(app)
                .get('/api/v1/announcements?active_now=true')
                .expect(200);
            expect(response.body.announcements.length).toBe(2);
            const ids = response.body.announcements.map(a => a.announcement_id);
            expect(ids).toContain(ann1.announcement_id);
            expect(ids).toContain(ann3_station1_active_now.announcement_id);
        });
        
        it('should combine filters: station_id and active_now=true', async () => {
            const response = await request(app)
                .get(`/api/v1/announcements?station_id=${testStation1.station_id}&active_now=true`)
                .expect(200);
            expect(response.body.announcements.length).toBe(1);
            expect(response.body.announcements[0].announcement_id).toBe(ann3_station1_active_now.announcement_id);
        });
    });

    describe('GET /api/v1/announcements/:announcementId', () => {
        let testAnnouncement;
        beforeEach(async () => {
            testAnnouncement = await announcementService.createAnnouncement({ message_content_it: 'Dettaglio Annuncio', message_type: 'ALERT' });
        });

        it('should return announcement details for a valid ID', async () => {
            const response = await request(app)
                .get(`/api/v1/announcements/${testAnnouncement.announcement_id}`)
                .expect(200);
            expect(response.body.success).toBe(true);
            expect(response.body.announcement.announcement_id).toBe(testAnnouncement.announcement_id);
            expect(response.body.announcement.message_content_it).toBe('Dettaglio Annuncio');
        });

        it('should return 404 if announcement ID does not exist', async () => {
            const response = await request(app)
                .get(`/api/v1/announcements/99999`)
                .expect(404);
            expect(response.body.message).toBe('Announcement with ID 99999 not found.');
        });

        it('should return 400 for an invalid announcement ID format', async () => {
            const response = await request(app)
                .get(`/api/v1/announcements/abc`)
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'announcementId' && e.message.includes('must be a positive integer'))).toBe(true);
        });
    });

    describe('PUT /api/v1/announcements/:announcementId', () => {
        let announcementToUpdate;
        beforeEach(async () => {
            announcementToUpdate = await announcementService.createAnnouncement({ message_content_it: 'Messaggio Originale', station_id: testStation1.station_id });
        });

        it('should update an existing announcement and return 200', async () => {
            const updatePayload = {
                message_content_it: 'Messaggio Aggiornato Importante!',
                is_active: false,
                message_type: 'CANCELLATION',
                station_id: null
            };
            const response = await request(app)
                .put(`/api/v1/announcements/${announcementToUpdate.announcement_id}`)
                .send(updatePayload)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.announcement.message_content_it).toBe(updatePayload.message_content_it);
            expect(response.body.announcement.is_active).toBe(false);
            expect(response.body.announcement.message_type).toBe('CANCELLATION');
            expect(response.body.announcement.station_id).toBeNull();

            const dbRes = await db.query('SELECT * FROM Announcement WHERE announcement_id = $1', [announcementToUpdate.announcement_id]);
            expect(dbRes.rows[0].is_active).toBe(false);
            expect(dbRes.rows[0].station_id).toBeNull();
        });

        it('should return 404 if announcement ID to update does not exist', async () => {
            const response = await request(app)
                .put(`/api/v1/announcements/99999`)
                .send({ message_content_it: 'Non importa' })
                .expect(404);
            expect(response.body.message).toBe('Announcement with ID 99999 not found.');
        });

        it('should return 400 for invalid update data (e.g., invalid message_type)', async () => {
            const response = await request(app)
                .put(`/api/v1/announcements/${announcementToUpdate.announcement_id}`)
                .send({ message_type: 'TIPO_SBAGLIATO' })
                .expect(400);
            expect(response.body.errors.some(e => e.field === 'message_type')).toBe(true);
        });
        
        it('should return 400 if no valid fields are provided for update', async () => {
            const response = await request(app)
                .put(`/api/v1/announcements/${announcementToUpdate.announcement_id}`)
                .send({})
                .expect(400);
            expect(response.body.errors.some(e => e.message.includes('At least one field'))).toBe(true);
        });

        it('should return 404 if updating with a non-existent station_id', async () => {
            const response = await request(app)
                .put(`/api/v1/announcements/${announcementToUpdate.announcement_id}`)
                .send({ station_id: 99988 })
                .expect(404);
            expect(response.body.message).toBe('Station not found.');
        });
    });

    describe('DELETE /api/v1/announcements/:announcementId', () => {
        let announcementToDelete;
        beforeEach(async () => {
            announcementToDelete = await announcementService.createAnnouncement({ message_content_it: 'Da Cancellare' });
        });

        it('should delete an existing announcement and return 204', async () => {
            await request(app)
                .delete(`/api/v1/announcements/${announcementToDelete.announcement_id}`)
                .expect(204);

            const dbRes = await db.query('SELECT * FROM Announcement WHERE announcement_id = $1', [announcementToDelete.announcement_id]);
            expect(dbRes.rowCount).toBe(0);
        });

        it('should return 404 if announcement ID to delete does not exist', async () => {
            const response = await request(app)
                .delete(`/api/v1/announcements/99999`)
                .expect(404);
            expect(response.body.message).toBe('Announcement with ID 99999 not found.');
        });
    });
});
