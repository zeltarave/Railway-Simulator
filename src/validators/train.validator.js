const { body, param, query } = require('express-validator');

const trainIdValidator = [
    param('trainId')
        .trim()
        .notEmpty().withMessage('Train ID is required.')
        .isString().withMessage('Train ID must be a string.')
        .isLength({ max: 7 }).withMessage('Train ID must be a string with a maximum length of 7 characters.')
        .customSanitizer(value => value.toUpperCase())
];

const createTrainValidator = [
    body('train_id')
        .trim()
        .notEmpty().withMessage('Train ID is required.')
        .isString({max: 7}).withMessage('Train ID must be a string with a maximum length of 7 characters.'),
    body('type')
        .optional({ checkFalsy: true })
        .trim()
        .isString().withMessage('Train type must be a string.')
        .isLength({ max: 100 }).withMessage('Train type must be at most 100 characters.'),
    body('operator')
        .optional({ checkFalsy: true })
        .trim()
        .isString().withMessage('Train operator must be a string.')
        .isLength({ max: 100 }).withMessage('Train operator must be at most 100 characters.'),
    body('last_position')
        .optional({ checkFalsy: true })
        .isString().withMessage('Last position must be a string.')
        .isLength({ max: 5 }).withMessage('Last position must be at most 5 characters.')
        .matches(/^[A-Z0-9]+$/).withMessage('Last position must consist of uppercase letters and numbers.'),
];

const updateTrainValidator = [
    body('type')
        .optional({ checkFalsy: true })
        .trim()
        .isString().withMessage('Train type must be a string.')
        .isLength({ max: 100 }).withMessage('Train type must be at most 100 characters.'),
    body('operator')
        .optional({ checkFalsy: true })
        .trim()
        .isString().withMessage('Train operator must be a string.')
        .isLength({ max: 100 }).withMessage('Train operator must be at most 100 characters.'),
    body('last_position')
        .optional({ checkFalsy: true })
        .isString().withMessage('Last position must be a string.')
        .isLength({ max: 5 }).withMessage('Last position must be at most 5 characters.')
        .matches(/^[A-Z0-9]+$/).withMessage('Last position must consist of uppercase letters and numbers.'),
];

const listTrainsValidator = [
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
        .isString().withMessage('sortBy must be a string.'),
    query('order')
        .optional()
        .isString().withMessage('Order must be a string.')
        .toUpperCase()
        .isIn(['ASC', 'DESC']).withMessage('Invalid order value. Must be "ASC" or "DESC".')
];

module.exports = {
    trainIdValidator,
    createTrainValidator,
    updateTrainValidator,
    listTrainsValidator,
};
