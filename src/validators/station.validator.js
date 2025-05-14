const { body, param, query } = require('express-validator');

const stationIdValidator = [
    param('stationId')
        .exists()
        .withMessage('Station ID is required.')
        .isInt({ min: 1 })
        .withMessage('Station ID must be a positive integer.'),
];

const createStationValidator = [
    body('name')
        .trim()
        .notEmpty().withMessage('Station name is required.')
        .isString()
        .withMessage('Station name must be a string')
        .isLength({ min: 2, max: 255 })
        .withMessage('Station name must be between 2 and 255 characters long.'),
    body('city')
        .optional({ checkFalsy: true})
        .trim()
        .isLength({ max: 100 })
        .withMessage('City name must be at most 100 characters long.'),
    body('country_code')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ min: 2, max: 2 })
        .withMessage('Country code must be 2 characters long.')
        .isAlpha()
        .withMessage('Country code must contain only alphabetic characters.'),
];

const updateStationValidator = [
    body('name')
        .optional({ checkFalsy: true })
        .trim()
        .notEmpty()
        .withMessage('Station name cannot be empty if provided')
        .isLength({ min: 2, max: 255 })
        .withMessage('Station name must be between 2 and 255 characters long'),
    body('city')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 })
        .withMessage('City name must be at most 100 characters long.'),
    body('country_code')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ min: 2, max: 2 })
        .withMessage('Country code must be 2 characters long.')
        .isAlpha()
        .withMessage('Country code must contain only alphabetic characters.'),
];

const listStationsValidator = [
    query('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be an integer between 1 and 100.')
        .toInt(),
    query('offset')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Offset must be a non-negative integer.')
        .toInt(),
    query('sortBy')
        .optional()
        .isString()
        .isIn(['station_id', 'name', 'city', 'country_code'])
        .withMessage('Invalid sortBy field.'),
    query('order')
        .optional()
        .isString()
        .toUpperCase()
        .isIn(['ASC', 'DESC'])
        .withMessage('Invalid order value. Must be "ASC" or "DESC".'),
];

module.exports = {
    stationIdValidator,
    createStationValidator,
    updateStationValidator,
    listStationsValidator
};