const levelCrossingService = require('../../../src/services/levelCrossing.service');
const db = require('../../../src/config/db.config');
const stationService = require('../../../src/services/station.service');
const ApiError = require('../../../src/utils/ApiError');
const { LC_ALLOWED_STATUSES } = require('../../../src/utils/constants');

jest.mock('../../../src/config/db.config', () => ({
    query: jest.fn(),
}));

jest.mock('../../../src/services/station.service', () => ({
    getStationById: jest.fn(),
}));

describe('LevelCrossing Service - Unit Tests', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('createLevelCrossing', () => {
        const lcData = { name: 'PL Via Nuova', description: 'Passaggio a livello automatico', current_status: 'OPEN' };
        const mockCreatedLc = { level_crossing_id: 1, ...lcData, last_status_change_at: new Date().toISOString() };

        it('should create and return a new level crossing', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockCreatedLc], rowCount: 1 });
            const result = await levelCrossingService.createLevelCrossing(lcData);
            expect(result).toEqual(mockCreatedLc);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO LevelCrossings (name, description, current_status, last_status_change_at)'),
                [lcData.name, lcData.description, lcData.current_status.toUpperCase()]
            );
        });

        it('should default status to OPEN if not provided', async () => {
            const dataWithoutStatus = { name: 'PL Senza Stato', description: 'Descrizione' };
            const expectedLc = { ...mockCreatedLc, ...dataWithoutStatus, current_status: 'OPEN' };
            db.query.mockResolvedValueOnce({ rows: [expectedLc], rowCount: 1 });
            await levelCrossingService.createLevelCrossing(dataWithoutStatus);
            expect(db.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO LevelCrossings'),
                [dataWithoutStatus.name, dataWithoutStatus.description, 'OPEN']
            );
        });

        it('should throw ApiError 400 if name is missing or empty', async () => {
            await expect(levelCrossingService.createLevelCrossing({ description: 'Senza nome' }))
                .rejects.toThrow(new ApiError(400, 'Level crossing name is required.'));
            await expect(levelCrossingService.createLevelCrossing({ name: '  ', description: 'Nome vuoto' }))
                .rejects.toThrow(new ApiError(400, 'Level crossing name is required.'));
        });

        it('should throw ApiError 400 for invalid status value', async () => {
            const invalidData = { ...lcData, current_status: 'INVALID_LC_STATUS' };
            await expect(levelCrossingService.createLevelCrossing(invalidData))
                .rejects.toThrow(new ApiError(400, `Invalid status: INVALID_LC_STATUS. Allowed statuses are: ${LC_ALLOWED_STATUSES.join(', ')}`));
        });

        it('should throw ApiError 409 if level crossing name already exists', async () => {
            const dbError = new Error('duplicate key value violates unique constraint "levelcrossings_name_key"');
            dbError.code = '23505';
            dbError.constraint = 'levelcrossings_name_key';
            db.query.mockRejectedValueOnce(dbError);
            await expect(levelCrossingService.createLevelCrossing(lcData))
                .rejects.toThrow(new ApiError(409, `Level crossing with name "${lcData.name}" already exists.`));
        });

        it('should throw ApiError 500 for other database errors', async () => {
            const explicitValidLcData = { 
                name: 'PL Test 500', 
                description: 'Test per errore DB', 
                current_status: 'OPEN'
            };
            
            const dbError = new Error('Some other DB error');
            db.query.mockRejectedValueOnce(dbError);

            await expect(levelCrossingService.createLevelCrossing(explicitValidLcData))
                .rejects.toThrow(new ApiError(500, 'Internal server error creating level crossing.'));
            
            expect(db.query).toHaveBeenCalledTimes(1);
        });
    });

    describe('getLevelCrossingById', () => {
        const lcId = 1;
        const mockLc = { level_crossing_id: lcId, name: 'PL Test', current_status: 'CLOSED' };

        it('should return a level crossing if found', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockLc], rowCount: 1 });
            const result = await levelCrossingService.getLevelCrossingById(lcId);
            expect(result).toEqual(mockLc);
            expect(db.query).toHaveBeenCalledWith('SELECT * FROM LevelCrossings WHERE level_crossing_id = $1', [lcId]);
        });

        it('should throw ApiError 404 if level crossing not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            await expect(levelCrossingService.getLevelCrossingById(999))
                .rejects.toThrow(new ApiError(404, `Level crossing with ID 999 not found.`));
        });

        it('should throw ApiError 500 for other database errors', async () => {
            const dbError = new Error('DB query failed');
            db.query.mockRejectedValueOnce(dbError);
            await expect(levelCrossingService.getLevelCrossingById(lcId))
                .rejects.toThrow(new ApiError(500, `Internal server error retrieving level crossing ${lcId}.`));
        });
    });

    describe('getAllLevelCrossings', () => {
        const mockLcs = [
            { level_crossing_id: 1, name: 'PL A', current_status: 'OPEN' },
            { level_crossing_id: 2, name: 'PL B', current_status: 'CLOSED' },
        ];

        it('should return level crossings with default options', async () => {
            db.query
                .mockResolvedValueOnce({ rows: mockLcs, rowCount: 2 })
                .mockResolvedValueOnce({ rows: [{ count: '2' }], rowCount: 1 });

            const result = await levelCrossingService.getAllLevelCrossings();
            expect(result.levelCrossings).toEqual(mockLcs);
            expect(result.totalLevelCrossings).toBe(2);
            expect(db.query.mock.calls[0][0]).toContain('ORDER BY "name" ASC');
            expect(db.query.mock.calls[0][1]).toEqual([10, 0]);
            expect(db.query.mock.calls[1][0]).toBe('SELECT COUNT(*) FROM LevelCrossings ;');
        });

        it('should filter by status', async () => {
            const statusFilter = 'CLOSED';
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            await levelCrossingService.getAllLevelCrossings({ status: statusFilter });
            expect(db.query.mock.calls[0][0]).toContain('WHERE current_status = $1');
            expect(db.query.mock.calls[0][1]).toEqual([statusFilter.toUpperCase(), 10, 0]);
            expect(db.query.mock.calls[1][0]).toContain('WHERE current_status = $1');
            expect(db.query.mock.calls[1][1]).toEqual([statusFilter.toUpperCase()]);
        });

        it('should ignore invalid status filter and log a warning', async () => {
            const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            
            await levelCrossingService.getAllLevelCrossings({ status: 'INVALID_STATUS' });
            
            expect(db.query.mock.calls[0][0]).not.toContain('current_status =');
            expect(consoleWarnSpy).toHaveBeenCalledWith('Invalid status filter ignored: INVALID_STATUS');
            consoleWarnSpy.mockRestore();
        });

        it('should throw ApiError 500 if list query fails', async () => {
            db.query.mockRejectedValueOnce(new Error('DB list query failed'));
            await expect(levelCrossingService.getAllLevelCrossings({}))
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving level crossings.'));
        });
    });

    describe('updateLevelCrossing', () => {
        const lcId = 1;
        const existingLc = { level_crossing_id: lcId, name: 'PL Vecchio', description: 'Old Desc', current_status: 'OPEN' };
        const updateData = { name: 'PL Nuovo', current_status: 'CLOSED', description: 'New Desc' };
        const mockUpdatedLc = { ...existingLc, ...updateData, last_status_change_at: expect.any(String) }; 

        beforeEach(() => {
            db.query.mockResolvedValueOnce({ rows: [existingLc], rowCount: 1 }); 
        });

        it('should update and return the level crossing', async () => {
            const expectedReturn = { ...mockUpdatedLc, current_status: updateData.current_status.toUpperCase()};
            db.query.mockResolvedValueOnce({ rows: [expectedReturn], rowCount: 1 }); 

            const result = await levelCrossingService.updateLevelCrossing(lcId, updateData);
            
            expect(result).toEqual(expectedReturn);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM LevelCrossings WHERE level_crossing_id = $1'); 
            
            const updateQueryCall = db.query.mock.calls[1];
            expect(updateQueryCall[0]).toContain('UPDATE LevelCrossings SET');
            expect(updateQueryCall[0]).toContain('"last_status_change_at" = NOW()'); 
            expect(updateQueryCall[0]).toContain('"name" = $');
            expect(updateQueryCall[0]).toContain('"description" = $');
            expect(updateQueryCall[0]).toContain('"current_status" = $');
            expect(updateQueryCall[1]).toEqual([updateData.name, updateData.description, updateData.current_status.toUpperCase(), lcId]);
        });

        it('should only update provided fields and last_status_change_at if status changes', async () => {
            const partialUpdate = { current_status: 'CLOSING' };
            const expectedReturn = { ...existingLc, current_status: 'CLOSING', last_status_change_at: expect.any(String) };
            db.query.mockResolvedValueOnce({ rows: [expectedReturn], rowCount: 1 }); 

            const result = await levelCrossingService.updateLevelCrossing(lcId, partialUpdate);
            expect(result.current_status).toBe('CLOSING');
            expect(result.name).toBe(existingLc.name); 
            
            const updateQueryCall = db.query.mock.calls[1]; 
            expect(updateQueryCall[0]).toContain('SET "last_status_change_at" = NOW(), "current_status" = $1');
            expect(updateQueryCall[1]).toEqual([partialUpdate.current_status.toUpperCase(), lcId]);
        });
        
        it('should NOT update last_status_change_at if status is not in updateData', async () => {
            const partialUpdateNoStatus = { name: 'PL Solo Nome' };
            const expectedReturn = { ...existingLc, name: 'PL Solo Nome' }; 
            db.query.mockResolvedValueOnce({ rows: [expectedReturn], rowCount: 1 }); 

            const result = await levelCrossingService.updateLevelCrossing(lcId, partialUpdateNoStatus);
            expect(result.name).toBe('PL Solo Nome');
            
            const updateQueryCall = db.query.mock.calls[1];
            expect(updateQueryCall[0]).toContain('SET "name" = $1');
            expect(updateQueryCall[0]).not.toContain('"last_status_change_at" = NOW()');
            expect(updateQueryCall[1]).toEqual([partialUpdateNoStatus.name, lcId]);
        });


        it('should throw ApiError 404 if level crossing to update is not found', async () => {
            db.query.mockReset(); 
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }); 
            await expect(levelCrossingService.updateLevelCrossing(999, updateData))
                .rejects.toThrow(new ApiError(404, `Level crossing with ID 999 not found.`));
        });

        it('should throw ApiError 400 for invalid status value in update', async () => {
            const invalidUpdate = { current_status: 'BAD_STATUS' };
            await expect(levelCrossingService.updateLevelCrossing(lcId, invalidUpdate))
                .rejects.toThrow(new ApiError(400, `Invalid status: BAD_STATUS. Allowed statuses are: ${LC_ALLOWED_STATUSES.join(', ')}`));
        });

        it('should throw ApiError 400 if no valid fields are provided for update', async () => {
            await expect(levelCrossingService.updateLevelCrossing(lcId, {}))
                .rejects.toThrow(new ApiError(400, 'No valid fields provided for update.'));
        });
        
        it('should throw ApiError 409 for unique constraint violation on name during update', async () => {
            const dbError = new Error('duplicate key');
            dbError.code = '23505';
            dbError.constraint = 'levelcrossings_name_key'; 
            db.query.mockRejectedValueOnce(dbError); 
            const conflictingUpdate = { name: 'NomeEsistente' };

            await expect(levelCrossingService.updateLevelCrossing(lcId, conflictingUpdate))
                .rejects.toThrow(new ApiError(409, `Level crossing name "${conflictingUpdate.name}" already exists.`));
        });

        it('should throw ApiError 500 for other DB errors during update', async () => {
            db.query.mockRejectedValueOnce(new Error('Other DB error for UPDATE')); 
            await expect(levelCrossingService.updateLevelCrossing(lcId, updateData))
                .rejects.toThrow(new ApiError(500, 'Internal server error updating level crossing.'));
        });
    });

    describe('updateLevelCrossingStatus', () => {
        const lcId = 1;
        const newStatus = 'CLOSED';
        const existingLc = { level_crossing_id: lcId, name: 'PL Test', current_status: 'OPEN' };
        const updatedLc = { ...existingLc, current_status: newStatus.toUpperCase(), last_status_change_at: expect.any(String) };

        it('should update only the status and last_status_change_at and return the updated LC', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingLc], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [updatedLc], rowCount: 1 });

            const result = await levelCrossingService.updateLevelCrossingStatus(lcId, newStatus);
            expect(result).toEqual(updatedLc);
            
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM LevelCrossings WHERE level_crossing_id = $1');
            const updateQueryCall = db.query.mock.calls[1];
            expect(updateQueryCall[0]).toContain('UPDATE LevelCrossings SET "last_status_change_at" = NOW(), "current_status" = $1');
            expect(updateQueryCall[1]).toEqual([newStatus.toUpperCase(), lcId]);
        });

        it('should throw ApiError 400 for invalid newStatus', async () => {
            await expect(levelCrossingService.updateLevelCrossingStatus(lcId, 'INVALID_STATUS'))
                .rejects.toThrow(new ApiError(400, `Invalid new status: INVALID_STATUS. Allowed statuses are: ${LC_ALLOWED_STATUSES.join(', ')}`));
            expect(db.query).not.toHaveBeenCalled(); 
        });

        it('should propagate ApiError 404 if level crossing not found by updateLevelCrossing', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }); 
            await expect(levelCrossingService.updateLevelCrossingStatus(999, newStatus))
                .rejects.toThrow(new ApiError(404, `Level crossing with ID 999 not found.`));
        });
    });

    describe('deleteLevelCrossing', () => {
        const lcId = 1;
        const mockExistingLc = { level_crossing_id: lcId, name: 'PL Da Cancellare', current_status: 'OPEN' };


        it('should return true if level crossing is deleted successfully', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingLc], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 1 });

            const result = await levelCrossingService.deleteLevelCrossing(lcId);

            expect(result).toBe(true);
            expect(db.query).toHaveBeenCalledTimes(2);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM LevelCrossings WHERE level_crossing_id = $1');
            expect(db.query.mock.calls[0][1]).toEqual([lcId]);
            expect(db.query.mock.calls[1][0]).toBe('DELETE FROM LevelCrossings WHERE level_crossing_id = $1');
            expect(db.query.mock.calls[1][1]).toEqual([lcId]);
        });

        it('should throw ApiError 404 if level crossing to delete is not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(levelCrossingService.deleteLevelCrossing(999))
                .rejects.toThrow(new ApiError(404, `Level crossing with ID 999 not found.`));
            
            expect(db.query).toHaveBeenCalledTimes(1);
            expect(db.query).toHaveBeenCalledWith('SELECT * FROM LevelCrossings WHERE level_crossing_id = $1', [999]);
        });

        it('should return false if delete operation affects no rows (e.g., race condition after getLevelCrossingById found it)', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingLc], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 0 });

            const result = await levelCrossingService.deleteLevelCrossing(lcId);
            expect(result).toBe(false);
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 500 for DB errors during delete operation', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockExistingLc], rowCount: 1 });
            db.query.mockRejectedValueOnce(new Error('DB delete error'));

            await expect(levelCrossingService.deleteLevelCrossing(lcId))
                .rejects.toThrow(new ApiError(500, 'Internal server error deleting level crossing.'));
            
            expect(db.query).toHaveBeenCalledTimes(2);
        });
    });
});