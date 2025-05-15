const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const extractedErrors = errors.array().map(error => ({
            field: error.path || error.param || 'general',
            message: error.msg || error.message,
         }));
        
        const validationApiError = new ApiError(400, 'Validation failed.');
        validationApiError.validationErrors = extractedErrors;

        return next(validationApiError);
    }
    next();
};

module.exports = {
    handleValidationErrors,
};