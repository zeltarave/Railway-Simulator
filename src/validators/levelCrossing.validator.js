const { body, param, query } = require('express-validator');
const { 
    LC_ALLOWED_STATUSES, 
    LC_ALLOWED_SORT_COLUMNS 
} = require('../services/levelCrossing.service');

const lcIdParamValidator = [
    param('lcId')
        .exists().withMessage('Level Crossing ID parameter is required.')
        .isInt({ min: 1 }).withMessage('Level Crossing ID parameter must be a positive integer.'),
];

const createLevelCrossingValidator = [
    body('name')
        .trim()
        .notEmpty().withMessage('name is required.')
        .isString().withMessage('name must be a string.')
        .isLength({ min: 3, max: 255 }).withMessage('name must be between 3 and 255 characters.'),
    body('description')
        .optional({ nullable: true })
        .trim()
        .isString().withMessage('description must be a string.')
        .isLength({ max: 1000 }).withMessage('description can be at most 1000 characters.'),
    body('current_status')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(LC_ALLOWED_STATUSES)
        .withMessage(`current_status must be one of: ${LC_ALLOWED_STATUSES.join(', ')}`),
];

const updateLevelCrossingValidator = [
    body('name')
        .optional()
        .trim()
        .notEmpty().withMessage('name cannot be empty if provided.')
        .isString().withMessage('name must be a string.')
        .isLength({ min: 3, max: 255 }).withMessage('name must be between 3 and 255 characters.'),
    body('description')
        .optional({ nullable: true })
        .trim()
        .isString().withMessage('description must be a string.')
        .isLength({ max: 1000 }).withMessage('description can be at most 1000 characters.'),
    body('current_status')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(LC_ALLOWED_STATUSES)
        .withMessage(`current_status must be one of: ${LC_ALLOWED_STATUSES.join(', ')}`),
    body().custom((value, { req }) => {
        const allowedFields = ['name', 'description', 'current_status'];
        if (allowedFields.every(field => req.body[field] === undefined)) {
            throw new Error(`At least one field (${allowedFields.join(', ')}) must be provided for update.`);
        }
        return true;
    }),
];

const listLevelCrossingsValidator = [
    query('limit')
        .optional()
        .isInt({ min: 1, max: 100 }).withMessage('Limit must be an integer between 1 and 100.')
        .toInt(),
    query('offset')
        .optional()
        .isInt({ min: 0 }).withMessage('Offset must be a non-negative integer.')
        .toInt(),
    query('sortBy')
        .optional()
        .isString().withMessage('sortBy must be a string.')
        .custom(value => {
            if (!LC_ALLOWED_SORT_COLUMNS.includes(value)) {
                throw new Error(`Invalid sortBy value. Allowed values are: ${LC_ALLOWED_SORT_COLUMNS.join(', ')}`);
            }
            return true;
        }),
    query('order')
        .optional()
        .isString().withMessage('Order must be a string.')
        .toUpperCase()
        .isIn(['ASC', 'DESC']).withMessage('Invalid order value. Must be "ASC" or "DESC".'),
    query('status')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(LC_ALLOWED_STATUSES)
        .withMessage(`Invalid status filter. Allowed values are: ${LC_ALLOWED_STATUSES.join(', ')}`),
];

const updateLevelCrossingStatusAdminValidator = [
    body('current_status')
        .exists().withMessage('current_status is required in the body.')
        .trim()
        .toUpperCase()
        .isIn(LC_ALLOWED_STATUSES)
        .withMessage(`current_status must be one of: ${LC_ALLOWED_STATUSES.join(', ')}`),
];


module.exports = {
    lcIdParamValidator,
    createLevelCrossingValidator,
    updateLevelCrossingValidator,
    listLevelCrossingsValidator,
    updateLevelCrossingStatusAdminValidator,
};