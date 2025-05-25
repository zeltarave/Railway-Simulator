const { body, param, query } = require('express-validator');

const trainIdValidator = [
    param('trainId')
        .exists().withMessage('Train ID is required.')
        .isInt({ min: 1 }).withMessage('Train ID must be a positive integer.'),
];

const createTrainValidator = [
    body('train_number')
        .trim()
        .notEmpty().withMessage('Train number is required.')
        .isString().withMessage('Train number must be a string.')
        .isLength({ min: 1, max: 50 }).withMessage('Train number must be between 1 and 50 characters.'),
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
    body('train_number')
        .optional()
        .trim()
        .notEmpty().withMessage('Train number cannot be empty if provided.')
        .isString().withMessage('Train number must be a string.')
        .isLength({ min: 1, max: 50 }).withMessage('Train number must be between 1 and 50 characters.'),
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
