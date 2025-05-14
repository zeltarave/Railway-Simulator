const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const extractedErrors = errors.array().map(error => ({ [err.path || 'general'] : error.msg }));
        return next(new ApiError(400, 'Validation failed', true,  JSON.stringify(extractedErrors)));
    }
    next();
};

module.exports = {
    handleValidationErrors,
};