const { body, param, query } = require('express-validator');

const { TRAIN_ROUTE_ALLOWED_STATUSES } = require('../utils/constants');

const trainIdParamValidator = [
    param('trainId')
        .trim()
        .notEmpty().withMessage('Train ID is required.')
        .isString().withMessage('Train ID must be a string.')
        .isLength({ max: 7 }).withMessage('Train ID must be a string with a maximum length of 7 characters.')
        .customSanitizer(value => value.toUpperCase())
];

const routeStopIdParamValidator = [
    param('routeStopId')
        .exists().withMessage('Route Stop ID parameter is required.')
        .isInt({ min: 1 }).withMessage('Route Stop ID parameter must be a positive integer.'),
];

const addStopValidator = [
    body('from_station_id')
        .exists().withMessage('from_station_id is required.')
        .isInt({ min: 1 }).withMessage('from_station_id must be a positive integer.'),
    body('to_station_id')
        .exists().withMessage('to_station_id is required.')
        .isInt({ min: 1 }).withMessage('to_station_id must be a positive integer.'),
    body('sequence_number')
        .exists().withMessage('sequence_number is required.')
        .isInt({ min: 1 }).withMessage('sequence_number must be a positive integer.'),
    body('platform_id')
        .optional({ nullable: true })
        .isInt({ min: 1 }).withMessage('platform_id, if provided, must be a positive integer.'),
    body('scheduled_arrival_time')
        .optional({ nullable: true })
        .isISO8601().withMessage('scheduled_arrival_time must be a valid ISO 8601 date-time string (YYYY-MM-DDTHH:mm:ss.sssZ).')
        .toDate(),
    body('scheduled_departure_time')
        .optional({ nullable: true })
        .isISO8601().withMessage('scheduled_departure_time must be a valid ISO 8601 date-time string.')
        .toDate(),
    body('status')
        .optional()
        .trim()
        .isString().withMessage('status must be a string.')
        .toUpperCase()
        .isIn(TRAIN_ROUTE_ALLOWED_STATUSES).withMessage(`status must be one of: ${TRAIN_ROUTE_ALLOWED_STATUSES.join(', ')}`),
    body('notes')
        .optional({ nullable: true })
        .isString().withMessage('notes must be a string.')
        .trim()
        .isLength({ max: 500 }).withMessage('notes can be at most 500 characters.'),
];

const updateStopValidator = [
    body('platform_id')
        .optional({ nullable: true })
        .isInt({ min: 1 }).withMessage('platform_id, if provided, must be a positive integer.'),
    body('scheduled_arrival_time')
        .optional({ nullable: true })
        .isISO8601().withMessage('scheduled_arrival_time must be a valid ISO 8601 date-time string.')
        .toDate(),
    body('scheduled_departure_time')
        .optional({ nullable: true })
        .isISO8601().withMessage('scheduled_departure_time must be a valid ISO 8601 date-time string.')
        .toDate(),
    body('actual_arrival_time')
        .optional({ nullable: true })
        .isISO8601().withMessage('actual_arrival_time must be a valid ISO 8601 date-time string.')
        .toDate(),
    body('actual_departure_time')
        .optional({ nullable: true })
        .isISO8601().withMessage('actual_departure_time must be a valid ISO 8601 date-time string.')
        .toDate(),
    body('status')
        .optional()
        .trim()
        .isString().withMessage('status must be a string.')
        .toUpperCase()
        .isIn(TRAIN_ROUTE_ALLOWED_STATUSES).withMessage(`status must be one of: ${TRAIN_ROUTE_ALLOWED_STATUSES.join(', ')}`),
    body('delay_arrival_minutes')
        .optional({ nullable: true })
        .isInt({ min: 0 }).withMessage('delay_arrival_minutes must be a non-negative integer.'),
    body('delay_departure_minutes')
        .optional({ nullable: true })
        .isInt({ min: 0 }).withMessage('delay_departure_minutes must be a non-negative integer.'),
    body('notes')
        .optional({ nullable: true })
        .isString().withMessage('notes must be a string.')
        .trim()
        .isLength({ max: 500 }).withMessage('notes can be at most 500 characters.'),
    body().custom((value, { req }) => {
        const allowedFields = [
            'platform_id', 'scheduled_arrival_time', 'scheduled_departure_time',
            'actual_arrival_time', 'actual_departure_time', 'status',
            'delay_arrival_minutes', 'delay_departure_minutes', 'notes'
        ];
        if (allowedFields.every(field => req.body[field] === undefined)) {
            throw new Error('At least one field must be provided for update.');
        }
        return true;
    }),
];

const listTrainRouteStopsValidator = [
    query('sortBy')
        .optional()
        .isString().withMessage('sortBy must be a string.'),
    query('order')
        .optional()
        .isString().withMessage('Order must be a string.')
        .toUpperCase()
        .isIn(['ASC', 'DESC']).withMessage('Invalid order value. Must be "ASC" or "DESC".'),
];


module.exports = {
    trainIdParamValidator,
    routeStopIdParamValidator,
    addStopValidator,
    updateStopValidator,
    listTrainRouteStopsValidator,
};
