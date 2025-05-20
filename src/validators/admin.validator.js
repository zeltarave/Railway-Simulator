// src/validators/admin.validator.js
const { body, param } = require('express-validator');

const { TRAIN_ROUTE_ALLOWED_STATUSES } = require('../utils/constants');

const routeStopIdParamValidator = [
    param('routeStopId')
        .exists().withMessage('Route Stop ID parameter is required.')
        .isInt({ min: 1 }).withMessage('Route Stop ID parameter must be a positive integer.'),
];

const updateRouteStopStatusValidator = [
    body('status')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(TRAIN_ROUTE_ALLOWED_STATUSES)
        .withMessage(`Status must be one of: ${TRAIN_ROUTE_ALLOWED_STATUSES.join(', ')}`),
    body('actual_arrival_time')
        .optional({ nullable: true })
        .isISO8601().withMessage('actual_arrival_time must be a valid ISO 8601 date-time string.')
        .toDate(),
    body('actual_departure_time')
        .optional({ nullable: true })
        .isISO8601().withMessage('actual_departure_time must be a valid ISO 8601 date-time string.')
        .toDate(),
    body('delay_arrival_minutes')
        .optional({ nullable: true })
        .isInt({ min: 0 }).withMessage('delay_arrival_minutes must be a non-negative integer.')
        .toInt(),
    body('delay_departure_minutes')
        .optional({ nullable: true })
        .isInt({ min: 0 }).withMessage('delay_departure_minutes must be a non-negative integer.')
        .toInt(),
    body('platform_id')
        .optional({ nullable: true })
        .isInt({ min: 1 }).withMessage('platform_id, if provided, must be a positive integer.')
        .toInt(),
    body('notes')
        .optional({ nullable: true })
        .isString().withMessage('notes must be a string.')
        .trim()
        .isLength({ max: 500 }).withMessage('notes can be at most 500 characters.'),
    body().custom((value, { req }) => {
        const allowedFields = [
            'status', 'actual_arrival_time', 'actual_departure_time',
            'delay_arrival_minutes', 'delay_departure_minutes', 'platform_id', 'notes'
        ];
        if (allowedFields.every(field => req.body[field] === undefined)) {
            throw new Error(`At least one field (${allowedFields.join(', ')}) must be provided for update.`);
        }
        return true;
    }),
];

module.exports = {
    routeStopIdParamValidator,
    updateRouteStopStatusValidator,
};
