const { body, param, query } = require('express-validator');

const { PLATFORM_ALLOWED_SORT_COLUMNS, PLATFORM_ALLOWED_STATUSES, PLATFORM_DEFAULT_SORT_BY, PLATFORM_DEFAULT_ORDER } = require('../utils/constants');

const platformIdParamValidator = [
    param('platformId')
        .exists().withMessage('Platform ID parameter is required.')
        .isInt({ min: 1 }).withMessage('Platform ID parameter must be a positive integer.'),
];

const stationIdParamValidator = [
    param('stationId')
        .exists().withMessage('Station ID parameter is required.')
        .isInt({ min: 1 }).withMessage('Station ID parameter must be a positive integer.'),
];

const createPlatformValidator = [
    body('platform_number')
        .trim()
        .notEmpty().withMessage('platform_number is required.')
        .isString().withMessage('platform_number must be a string.')
        .isLength({ min: 1, max: 10 }).withMessage('platform_number must be between 1 and 10 characters.'),
    body('status')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(PLATFORM_ALLOWED_STATUSES).withMessage(`status must be one of: ${PLATFORM_ALLOWED_STATUSES.join(', ')}`),
];

const updatePlatformValidator = [
    body('platform_number')
        .optional()
        .trim()
        .notEmpty().withMessage('platform_number cannot be empty if provided.')
        .isString().withMessage('platform_number must be a string.')
        .isLength({ min: 1, max: 10 }).withMessage('platform_number must be between 1 and 10 characters.'),
    body('status')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(PLATFORM_ALLOWED_STATUSES).withMessage(`status must be one of: ${PLATFORM_ALLOWED_STATUSES.join(', ')}`),
    body('current_train_id')
        .optional({ nullable: true })
        .trim()
        .notEmpty().withMessage('Train ID is required.')
        .isString().withMessage('Train ID must be a string.')
        .isLength({ max: 7 }).withMessage('Train ID must be a string with a maximum length of 7 characters.')
        .customSanitizer(value => value.toUpperCase()),
    body().custom((value, { req }) => {
        const allowedFields = ['platform_number', 'status', 'current_train_id'];
        if (allowedFields.every(field => req.body[field] === undefined)) {
            throw new Error('At least one field (platform_number, status, current_train_id) must be provided for update.');
        }
        return true;
    }),
];

const listPlatformsValidator = [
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
            if (!PLATFORM_ALLOWED_SORT_COLUMNS.includes(value)) {
                throw new Error(`Invalid sortBy value. Allowed values are: ${PLATFORM_ALLOWED_SORT_COLUMNS.join(', ')}`);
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
        .isIn(PLATFORM_ALLOWED_STATUSES).withMessage(`Invalid status filter. Allowed values are: ${PLATFORM_ALLOWED_STATUSES.join(', ')}`),
];

const assignTrainValidator = [
    body('train_id')
        .trim()
        .notEmpty().withMessage('Train ID is required.')
        .isString().withMessage('Train ID must be a string.')
        .isLength({ max: 7 }).withMessage('Train ID must be a string with a maximum length of 7 characters.')
        .customSanitizer(value => value.toUpperCase())
];

module.exports = {
    platformIdParamValidator,
    stationIdParamValidator,
    createPlatformValidator,
    updatePlatformValidator,
    listPlatformsValidator,
    assignTrainValidator,
};
