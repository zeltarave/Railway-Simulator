const trainService = require('../../../src/services/train.service');
const db = require('../../../src/config/db.config');
const ApiError = require('../../../src/utils/ApiError');

jest.mock('../../../src/config/db.config', () => ({
    query: jest.fn(),
}));

const { UNIQUE_VIOLATION_PSQL_CODE, TRAIN_DEFAULT_SORT_BY, TRAIN_DEFAULT_ORDER } = require('../../../src/utils/constants');


describe('Train Service - Unit Tests', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('createTrain', () => {
        const trainData = { train_number: 'FR9550', type: 'Frecciarossa', operator: 'Trenitalia', last_position: 'A1' };
        const mockCreatedTrain = { train_id: 1, ...trainData };

        it('should create and return a new train', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockCreatedTrain], rowCount: 1 });

            const result = await trainService.createTrain(trainData);

            expect(result).toEqual(mockCreatedTrain);
            expect(db.query).toHaveBeenCalledWith(
                'INSERT INTO Train (train_number, type, operator, last_position) VALUES ($1, $2, $3, $4) RETURNING *',
                [trainData.train_number, trainData.type, trainData.operator, trainData.last_position]
            );
        });

        it('should throw ApiError 409 if train_number already exists', async () => {
            const dbError = new Error('duplicate key value');
            dbError.code = UNIQUE_VIOLATION_PSQL_CODE;
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainService.createTrain(trainData))
                .rejects.toThrow(new ApiError(409, `Train with number "${trainData.train_number}" already exists.`));
        });

        it('should throw ApiError 500 for other database errors', async () => {
            const dbError = new Error('Some other DB error');
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainService.createTrain(trainData))
                .rejects.toThrow(new ApiError(500, 'Internal server error creating train.'));
        });
    });

    describe('getTrainById', () => {
        const trainId = 1;
        const mockTrain = { train_id: trainId, train_number: 'IC600', type: 'Intercity', operator: 'Trenitalia', last_position: 'B2' };

        it('should return a train if found', async () => {
            db.query.mockResolvedValueOnce({ rows: [mockTrain], rowCount: 1 });

            const result = await trainService.getTrainById(trainId);

            expect(result).toEqual(mockTrain);
            expect(db.query).toHaveBeenCalledWith('SELECT * FROM Train WHERE train_id = $1', [trainId]);
        });

        it('should throw ApiError 404 if train not found', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainService.getTrainById(999))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
        });

        it('should throw original error if db query fails for reasons other than not found', async () => {
            const dbError = new Error('Internal server error retrieving train.');
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainService.getTrainById(1)).rejects.toThrow(dbError);
        });
    });

    describe('getAllTrains', () => {
        it('should return trains and total count with default options', async () => {
            const mockTrains = [
                { train_id: 1, train_number: 'T1', type: 'Reg', operator: 'OpA', last_position: 'A1' },
                { train_id: 2, train_number: 'T2', type: 'IC', operator: 'OpB', last_position: 'B2' },
            ];
            db.query
                .mockResolvedValueOnce({ rows: mockTrains, rowCount: 2 })
                .mockResolvedValueOnce({ rows: [{ count: '2' }], rowCount: 1 });

            const result = await trainService.getAllTrains();

            expect(result.trains).toEqual(mockTrains);
            expect(result.totalTrains).toBe(2);
            expect(db.query.mock.calls[0][0]).toContain(`ORDER BY ${TRAIN_DEFAULT_SORT_BY} ${TRAIN_DEFAULT_ORDER}`);
            expect(db.query.mock.calls[0][1]).toEqual([10, 0]);
            expect(db.query.mock.calls[1][0]).toBe('SELECT COUNT(*) FROM Train');
        });

        it('should use provided pagination and sorting options', async () => {
            const options = { limit: 5, offset: 10, sortBy: 'type', order: 'DESC' };
            db.query
                .mockResolvedValueOnce({ rows: [], rowCount: 0 })
                .mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });

            await trainService.getAllTrains(options);

            expect(db.query.mock.calls[0][0]).toContain(`ORDER BY ${options.sortBy} ${options.order}`);
            expect(db.query.mock.calls[0][1]).toEqual([options.limit, options.offset]);
        });

        it('should default to TRAIN_DEFAULT_SORT_BY and TRAIN_DEFAULT_ORDER if sortBy or order are invalid/not in allowed list', async () => {
            const options = { sortBy: 'invalidColumn', order: 'INVALID_ORDER' };
            db.query
                .mockResolvedValueOnce({ rows: [], rowCount: 0 })
                .mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 });
            
            await trainService.getAllTrains(options);
            expect(db.query.mock.calls[0][0]).toContain(`ORDER BY ${TRAIN_DEFAULT_SORT_BY} ${TRAIN_DEFAULT_ORDER}`);
        });


        it('should throw ApiError 500 if database query for list fails', async () => {
            db.query.mockRejectedValueOnce(new Error('DB error for list'));

            await expect(trainService.getAllTrains())
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving trains.'));
        });

        it('should throw ApiError 500 if database query for count fails', async () => {
            db.query
                .mockResolvedValueOnce({ rows: [], rowCount: 0 })
                .mockRejectedValueOnce(new Error('DB error for count'));

            await expect(trainService.getAllTrains())
                .rejects.toThrow(new ApiError(500, 'Internal server error retrieving trains.'));
        });

        it('should return totalTrains NaN if count query result is malformed', async () => {
            db.query
                .mockResolvedValueOnce({ rows: [], rowCount: 0 })
                .mockResolvedValueOnce({ rows: [{ not_count: '5' }], rowCount: 1 });

            const result = await trainService.getAllTrains();
            expect(result.totalTrains).toBeNaN();
        });
    });

    describe('updateTrain', () => {
        const trainId = 1;
        const existingTrain = { train_id: trainId, train_number: 'FR9000', type: 'Frecciarossa', operator: 'Trenitalia', last_position: 'A1' };
        const updateData = { train_number: 'FR9001', type: 'Frecciarossa Super', last_position: 'A2' };

        it('should update and return the train if found', async () => {
            const expectedUpdatedTrain = { ...existingTrain, ...updateData };
            db.query.mockResolvedValueOnce({ rows: [existingTrain], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rows: [expectedUpdatedTrain], rowCount: 1 });

            const result = await trainService.updateTrain(trainId, updateData);

            expect(result).toEqual(expectedUpdatedTrain);
            expect(db.query).toHaveBeenCalledTimes(2);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Train WHERE train_id = $1');
            expect(db.query.mock.calls[1][0]).toMatch('UPDATE Train SET train_number = \$1, type = \$2, operator = \$3, last_position = \$4 WHERE train_id = \$5 RETURNING \*');
            expect(db.query.mock.calls[1][1]).toEqual([
                updateData.train_number,
                updateData.type,
                existingTrain.operator,
                updateData.last_position,
                trainId
            ]);
        });

        it('should throw ApiError 404 if train to update is not found (from getTrainById)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainService.updateTrain(999, updateData))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
            expect(db.query).toHaveBeenCalledTimes(1);
        });

        it('should throw ApiError 409 if updated train_number conflicts', async () => {
            const conflictError = new Error('duplicate key');
            conflictError.code = UNIQUE_VIOLATION_PSQL_CODE;

            db.query.mockResolvedValueOnce({ rows: [existingTrain], rowCount: 1 });
            db.query.mockRejectedValueOnce(conflictError);

            await expect(trainService.updateTrain(trainId, updateData))
                .rejects.toThrow(new ApiError(409, `Train number "${updateData.train_number}" already exists.`));
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 500 for other DB errors during update', async () => {
            const dbError = new Error('Other DB error during update');

            db.query.mockResolvedValueOnce({ rows: [existingTrain], rowCount: 1 });
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainService.updateTrain(trainId, updateData))
                .rejects.toThrow(new ApiError(500, 'Internal server error updating train.'));
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should use existing values if not provided in updateData', async () => {
            const partialUpdate = { type: 'Intercity Plus' };
            const expectedResult = { ...existingTrain, type: partialUpdate.type };
             db.query.mockResolvedValueOnce({ rows: [existingTrain], rowCount: 1 });
             db.query.mockResolvedValueOnce({ rows: [expectedResult], rowCount: 1 });

            await trainService.updateTrain(trainId, partialUpdate);
            expect(db.query.mock.calls[1][1]).toEqual([
                existingTrain.train_number,
                partialUpdate.type,
                existingTrain.operator,
                existingTrain.last_position,
                trainId
            ]);
        });
    });

    describe('deleteTrain', () => {
        const trainId = 1;
        const existingTrain = { train_id: trainId, train_number: 'DEL123', type: 'Cargo', operator: 'Mercitalia', last_position: 'C1' };

        it('should return true if train is found and deleted successfully', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingTrain], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 1 });

            const result = await trainService.deleteTrain(trainId);

            expect(result).toBe(true);
            expect(db.query).toHaveBeenCalledTimes(2);
            expect(db.query.mock.calls[0][0]).toBe('SELECT * FROM Train WHERE train_id = $1');
            expect(db.query.mock.calls[1][0]).toBe('DELETE FROM Train WHERE train_id = $1');
            expect(db.query.mock.calls[1][1]).toEqual([trainId]);
        });

        it('should throw ApiError 404 if train to delete is not found (from getTrainById)', async () => {
            db.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });

            await expect(trainService.deleteTrain(999))
                .rejects.toThrow(new ApiError(404, 'Train not found.'));
            expect(db.query).toHaveBeenCalledTimes(1);
        });

        it('should return false if delete operation affects no rows (e.g. race condition)', async () => {
            db.query.mockResolvedValueOnce({ rows: [existingTrain], rowCount: 1 });
            db.query.mockResolvedValueOnce({ rowCount: 0 });

            const result = await trainService.deleteTrain(trainId);
            expect(result).toBe(false);
            expect(db.query).toHaveBeenCalledTimes(2);
        });

        it('should throw ApiError 500 for DB errors during delete operation', async () => {
            const dbError = new Error('DB error during delete');

            db.query.mockResolvedValueOnce({ rows: [existingTrain], rowCount: 1 });
            db.query.mockRejectedValueOnce(dbError);

            await expect(trainService.deleteTrain(trainId))
                .rejects.toThrow(new ApiError(500, 'Internal server error deleting train.'));
            expect(db.query).toHaveBeenCalledTimes(2);
        });
    });
});
