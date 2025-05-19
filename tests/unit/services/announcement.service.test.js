const announcementService = require('../../../src/services/announcement.service');
const db = require('../../../src/config/db.config');
const stationService = require('../../../src/services/station.service');
const ApiError = require('../../../src/utils/ApiError');
const ALLOWED_ANNOUNCEMENT_TYPES = ['INFO', 'WARNING', 'ALERT', 'UPDATE', 'CANCELLATION', 'SERVICE'];

jest.mock('../../../src/config/db.config', () => ({
    query: jest.fn(),
}));

jest.mock('../../../src/services/station.service', () => ({
    getStationById: jest.fn(),
}));

describe('Announcement Service - Unit Tests', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('createAnnouncement', () => {
        const baseAnnouncementData = {
            message_content_it: 'Test annuncio importante!',
            message_type: 'INFO',
            is_active: true,
        };
        const stationId = 1;
        const mockCreatedAnnouncement = { announcement_id: 1, ...baseAnnouncementData, station_id: null, valid_from: null, valid_until: null };

        beforeEach(() => {
            stationService.getStationById.mockResolvedValue({ station_id: stationId, name: 'Stazione Test' });
        });

        it('should create a general announcement successfully with default values', async () => {
            const data = { message_content_it: 'Generale' };
            const expectedReturn = { announcement_id: 1, ...data, station_id: null, message_type: 'INFO', is_active: true, valid_from: null, valid_until: null};
            db.query.mockResolvedValueOnce({ rows: [expectedReturn], rowCount: 1 });

            const result = await announcementService.createAnnouncement(data);

            expect(result).toEqual(expectedReturn);
            expect(stationService.getStationById).not.toHaveBeenCalled();
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO Announcement'),
                [null, data.message_content_it, 'INFO', true, null, null]
            );
        });

        it('should create a station-specific announcement successfully', async () => {
            const data = { ...baseAnnouncementData, station_id: stationId };
            const expectedReturn = { ...mockCreatedAnnouncement, ...data };
            db.query.mockResolvedValueOnce({ rows: [expectedReturn], rowCount: 1 });

            const result = await announcementService.createAnnouncement(data);

            expect(result).toEqual(expectedReturn);
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO Announcement'),
                [stationId, data.message_content_it, data.message_type.toUpperCase(), data.is_active, null, null]
            );
        });

        it('should create an announcement with all fields provided', async () => {
            const fullData = {
                station_id: stationId,
                message_content_it: 'Annuncio completo',
                message_type: 'WARNING',
                is_active: false,
                valid_from: '2025-01-01T00:00:00Z',
                valid_until: '2025-01-02T00:00:00Z',
            };
            const expectedReturn = { announcement_id: 3, ...fullData };
            db.query.mockResolvedValueOnce({ rows: [expectedReturn], rowCount: 1 });

            const result = await announcementService.createAnnouncement(fullData);

            expect(result).toEqual(expectedReturn);
            expect(stationService.getStationById).toHaveBeenCalledWith(stationId);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO Announcement'),
                [
                    fullData.station_id,
                    fullData.message_content_it,
                    fullData.message_type.toUpperCase(),
                    fullData.is_active,
                    fullData.valid_from,
                    fullData.valid_until,
                ]
            );
        });

        it('should throw ApiError 400 if message_content_it is missing or empty', async () => {
            await expect(announcementService.createAnnouncement({ message_type: 'INFO' }))
                .rejects.toThrow(new ApiError(400, 'message_content_it is required.'));
            await expect(announcementService.createAnnouncement({ message_content_it: '  ', message_type: 'INFO' }))
                .rejects.toThrow(new ApiError(400, 'message_content_it is required.'));
        });

        it('should throw ApiError 400 for invalid message_type', async () => {
            const data = { ...baseAnnouncementData, message_type: 'INVALID_TYPE' };
            await expect(announcementService.createAnnouncement(data))
                .rejects.toThrow(new ApiError(400, `Invalid message_type: INVALID_TYPE. Allowed types are: ${ALLOWED_ANNOUNCEMENT_TYPES.join(', ')}`));
        });

        it('should throw ApiError 404 if provided station_id does not exist', async () => {
            stationService.getStationById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Station not found.'));
            const data = { ...baseAnnouncementData, station_id: 999 };
            await expect(announcementService.createAnnouncement(data))
                .rejects.toThrow(new ApiError(404, 'Station not found.'));
            expect(stationService.getStationById).toHaveBeenCalledWith(999);
        });

        it('should throw ApiError 500 for other database errors', async () => {
            const explicitValidData = {
                message_content_it: 'Valid content for 500 error test',
                message_type: 'INFO',
                is_active: true,
                station_id: stationId 
            };
            


            const dbError = new Error('DB connection failed');
            db.query.mockRejectedValueOnce(dbError);
            await expect(announcementService.createAnnouncement(explicitValidData))
                .rejects.toThrow(new ApiError(500, 'Internal server error creating announcement.'));
            
            if (explicitValidData.station_id) {
                expect(stationService.getStationById).toHaveBeenCalledWith(explicitValidData.station_id);
            }
            expect(db.query).toHaveBeenCalledTimes(1);
        });
    });

    describe('getAnnouncementById', () => {
        const announcementId = 1;
        const mockAnnouncement = { announcement_id: announcementId, message_content_it: 'Test', message_type: 'INFO' };

        it('should return an announcement if found', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockAnnouncement], rowCount: 1 });
            const result = await announcementService.getAnnouncementById(announcementId);
            expect(result).toEqual(mockAnnouncement);
            expect(db.query).toHaveBeenCalledWith('SELECT * FROM Announcement WHERE announcement_id = $1', [announcementId]);
        });

        it('should throw ApiError 404 if announcement not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(announcementService.getAnnouncementById(999))
                .rejects.toThrow(new ApiError(404, `Announcement with ID 999 not found.`));
        });

        it('should throw ApiError 500 for other database errors', async () => {
            const dbError = new Error('DB query failed');
            db.query.mockRejectedValueOnce(dbError);
            await expect(announcementService.getAnnouncementById(announcementId))
                .rejects.toThrow(new ApiError(500, `Internal server error retrieving announcement ${announcementId}.`));
        });
    });

    describe('getAllAnnouncements', () => {
        const mockAnnouncements = [
            { announcement_id: 1, message_content_it: 'Annuncio 1', message_type: 'INFO', is_active: true },
            { announcement_id: 2, message_content_it: 'Annuncio 2', message_type: 'WARNING', is_active: false },
        ];

        it('should return announcements with default options', async () => {
            db.query
                .mockResolvedValueOnce({ rows: mockAnnouncements, rowCount: 2 }) 
                .mockResolvedValueOnce({ rows: [{ count: '2' }], rowCount: 1 });  

            const result = await announcementService.getAllAnnouncements();
            expect(result.announcements).toEqual(mockAnnouncements);
            expect(result.totalAnnouncements).toBe(2);
            expect(db.query.mock.calls[0][0]).toContain('ORDER BY "created_at" DESC'); 
            expect(db.query.mock.calls[0][1]).toEqual([10, 0]); 
            expect(db.query.mock.calls[1][0]).toBe('SELECT COUNT(*) FROM Announcement ;'); 
        });

        it('should filter by station_id', async () => {
            const stationIdFilter = 1;
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            await announcementService.getAllAnnouncements({ station_id: stationIdFilter });
            expect(db.query.mock.calls[0][0]).toContain('WHERE station_id = $1');
            expect(db.query.mock.calls[0][1]).toEqual([stationIdFilter, 10, 0]); 
            expect(db.query.mock.calls[1][0]).toContain('WHERE station_id = $1');
            expect(db.query.mock.calls[1][1]).toEqual([stationIdFilter]);
        });

        it('should filter by is_active (true)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            await announcementService.getAllAnnouncements({ is_active: 'true' });
            expect(db.query.mock.calls[0][0]).toContain('WHERE is_active = $1');
            expect(db.query.mock.calls[0][1]).toEqual([true, 10, 0]);
        });

        it('should filter by is_active (false)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            await announcementService.getAllAnnouncements({ is_active: false });
            expect(db.query.mock.calls[0][0]).toContain('WHERE is_active = $1');
            expect(db.query.mock.calls[0][1]).toEqual([false, 10, 0]);
        });

        it('should filter by message_type', async () => {
            const messageType = 'WARNING';
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            await announcementService.getAllAnnouncements({ message_type: messageType });
            expect(db.query.mock.calls[0][0]).toContain('WHERE message_type = $1');
            expect(db.query.mock.calls[0][1]).toEqual([messageType, 10, 0]);
        });

        it('should filter for active_now=true', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            await announcementService.getAllAnnouncements({ active_now: 'true' });
            const expectedWhere = 'WHERE (valid_from IS NULL OR valid_from <= NOW()) AND (valid_until IS NULL OR valid_until >= NOW()) AND is_active = true';
            expect(db.query.mock.calls[0][0]).toContain(expectedWhere);
            expect(db.query.mock.calls[1][0]).toContain(expectedWhere);
        });
        
        it('should combine multiple filters (station_id, is_active, active_now)', async () => {
            const stationIdFilter = 1;
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            await announcementService.getAllAnnouncements({ station_id: stationIdFilter, is_active: true, active_now: true });
            
            const listQuery = db.query.mock.calls[0][0];
            expect(listQuery).toContain('WHERE station_id = $1 AND is_active = $2 AND (valid_from IS NULL OR valid_from <= NOW()) AND (valid_until IS NULL OR valid_until >= NOW())');
            expect(db.query.mock.calls[0][1]).toEqual([stationIdFilter, true, 10, 0]); 
        });


        it('should ignore invalid message_type filter and log a warning', async () => {
            const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            
            await announcementService.getAllAnnouncements({ message_type: 'INVALID_FILTER' });
            
            expect(db.query.mock.calls[0][0]).not.toContain('message_type ='); 
            expect(consoleWarnSpy).toHaveBeenCalledWith('Invalid message_type filter ignored: INVALID_FILTER');
            consoleWarnSpy.mockRestore();
        });

        it('should throw ApiError 500 if list query fails', async () => {
            db.query.mockRejectedValueOnce(new Error('DB list query failed'));
            await expect(announcementService.getAllAnnouncements({}))
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving announcements.'));
        });
    });

        describe('updateAnnouncement', () => {
        const announcementId = 1;
        const existingAnnouncement = { announcement_id: announcementId, message_content_it: 'Vecchio messaggio', message_type: 'INFO', is_active: true, station_id: null };
        const updateData = { message_content_it: 'Nuovo messaggio!', is_active: false, message_type: 'ALERT' };
        const mockUpdatedAnnouncement = { ...existingAnnouncement, ...updateData };

        beforeEach(() => {
            stationService.getStationById.mockResolvedValue({ station_id: 1, name: 'Stazione Valida' });
        });

        it('should update and return the announcement', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingAnnouncement], rowCount: 1 }); 
            db.query.mockResolvedValueOnce({ rows: [mockUpdatedAnnouncement], rowCount: 1 }); 

            const result = await announcementService.updateAnnouncement(announcementId, updateData);

            expect(result).toEqual(mockUpdatedAnnouncement);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Announcement WHERE announcement_id = $1');
            expect(db.query.mock.calls[1][0]).toContain('UPDATE Announcement SET');
            expect(db.query.mock.calls[1][1]).toEqual([
                updateData.message_content_it,
                updateData.message_type.toUpperCase(),
                updateData.is_active,
                announcementId
            ]);
        });
        
        it('should correctly update station_id to a new value or null', async () => {
            const newStationId = 1;
            
            let updatePayload = { station_id: newStationId };
            db.query.mockResolvedValueOnce({ rows: [existingAnnouncement], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [{ ...existingAnnouncement, station_id: newStationId }], rowCount: 1 });
            stationService.getStationById.mockResolvedValueOnce({ station_id: newStationId });

            await announcementService.updateAnnouncement(announcementId, updatePayload);
            expect(stationService.getStationById).toHaveBeenCalledWith(newStationId);

            const updateQueryCall1 = db.query.mock.calls.find(call => call[0].includes('UPDATE Announcement SET'));
            expect(updateQueryCall1[1]).toEqual([newStationId, announcementId]); 

            db.query.mockClear();
            stationService.getStationById.mockClear(); 
            
            updatePayload = { station_id: null };
            db.query.mockResolvedValueOnce({ rows: [existingAnnouncement], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [{ ...existingAnnouncement, station_id: null }], rowCount: 1 });

            await announcementService.updateAnnouncement(announcementId, updatePayload);
            expect(stationService.getStationById).not.toHaveBeenCalled(); 
            const updateQueryCall2 = db.query.mock.calls.find(call => call[0].includes('UPDATE Announcement SET'));
            expect(updateQueryCall2[1]).toEqual([null, announcementId]);
        });


        it('should throw ApiError 404 if announcement to update is not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(announcementService.updateAnnouncement(999, updateData))
                .rejects.toThrow(new ApiError(404, `Announcement with ID 999 not found.`));
        });

        it('should throw ApiError 400 for invalid message_type in update', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingAnnouncement], rowCount: 1 }); 
            const invalidUpdate = { message_type: 'BAD_TYPE' };
            await expect(announcementService.updateAnnouncement(announcementId, invalidUpdate))
                .rejects.toThrow(new ApiError(400, `Invalid message_type: BAD_TYPE. Allowed types are: ${ALLOWED_ANNOUNCEMENT_TYPES.join(', ')}`));
        });

        it('should throw ApiError 400 if no valid fields are provided for update', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingAnnouncement], rowCount: 1 }); 
            await expect(announcementService.updateAnnouncement(announcementId, {}))
                .rejects.toThrow(new ApiError(400, 'No valid fields provided for update.'));
        });
        
        it('should throw ApiError 404 if updating with non-existent station_id', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingAnnouncement], rowCount: 1 }); 
            stationService.getStationById.mockReset().mockRejectedValueOnce(new ApiError(404, 'Station not found.'));
            const updateWithInvalidStation = { station_id: 999 };
            await expect(announcementService.updateAnnouncement(announcementId, updateWithInvalidStation))
                .rejects.toThrow(new ApiError(404, 'Station not found.'));
        });


        it('should throw ApiError 500 for other DB errors during update', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingAnnouncement], rowCount: 1 }); 
            db.query.mockRejectedValueOnce(new Error('Other DB error for UPDATE')); 
            await expect(announcementService.updateAnnouncement(announcementId, updateData))
                .rejects.toThrow(new ApiError(500, 'Internal server error updating announcement.'));
        });
    });

    describe('deleteAnnouncement', () => {
        const announcementId = 1;

        const mockExistingAnnouncement = { announcement_id: announcementId, message_content_it: 'To Delete' };

        beforeEach(() => {
            jest.spyOn(announcementService, 'getAnnouncementById').mockImplementation(async (id) => {
                if (id === announcementId) return { announcement_id: announcementId };
                throw new ApiError(404, `Announcement with ID ${id} not found.`);
            });
        });
         afterEach(() => {
            if (announcementService.getAnnouncementById.mockRestore) {
                announcementService.getAnnouncementById.mockRestore();
            }
        });

        it('should return true if announcement is deleted successfully', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingAnnouncement], rowCount: 1 }); 
            db.query.mockResolvedValueOnce({ rowCount: 1 }); 

            const result = await announcementService.deleteAnnouncement(announcementId);
            expect(result).toBe(true);
            expect(db.query).toHaveBeenCalledTimes(2);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Announcement WHERE announcement_id = $1');
            expect(db.query.mock.calls[1][0]).toBe('DELETE FROM Announcement WHERE announcement_id = $1');
            expect(db.query.mock.calls[1][1]).toEqual([announcementId]);
        });

        it('should throw ApiError 404 if announcement to delete is not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }); 
            await expect(announcementService.deleteAnnouncement(999))
                .rejects.toThrow(new ApiError(404, `Announcement with ID 999 not found.`));
            expect(db.query).toHaveBeenCalledTimes(1);
        });

        it('should return false if delete affects no rows (e.g. race condition)', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingAnnouncement], rowCount: 1 }); 
            db.query.mockResolvedValueOnce({ rowCount: 0 }); 

            const result = await announcementService.deleteAnnouncement(announcementId);
            expect(result).toBe(false);
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 500 for DB errors during delete', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingAnnouncement], rowCount: 1 });
            db.query.mockRejectedValueOnce(new Error('DB delete error'));

            await expect(announcementService.deleteAnnouncement(announcementId))
                .rejects.toThrow(new ApiError(500, 'Internal server error deleting announcement.'));
            
            expect(db.query).toHaveBeenCalledTimes(2); 
        });
    });
});
