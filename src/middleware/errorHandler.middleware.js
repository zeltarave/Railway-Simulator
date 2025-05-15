const ApiError = require('../utils/ApiError');

const errorHandler = (err, req, res, next) => {
    let error = err;

    if (!(error instanceof ApiError)) {
        const statusCode = error.statusCode || (error.code === '23505' ? 409 : 500);
        const message = error.message || 'An unexpected error occurred.';
        error = new ApiError(statusCode, message, false, error.stack);
    }

    const responseBody = {
        success: false,
        message: error.message,
    };

    if (error.validationErrors) {
        responseBody.errors = error.validationErrors;
    }

    if (process.env.NODE_ENV === 'development') {
        if (!error.isOperational || (error.isOperational && !error.validationErrors && error.stack)) {
            responseBody.stack = error.stack;
        }
    }

    console.error(
        `[${new Date().toISOString()}] ERROR: ${error.statusCode} - ${error.message} - URL: ${req.originalUrl} - Method: ${req.method}`
    );

    if (process.env.NODE_ENV === 'development') {
        if (responseBody.stack) {
            console.error('Stack:', responseBody.stack);
        } else if (error.validationErrors) {
            console.error('Validation Errors:', JSON.stringify(error.validationErrors, null, 2));
        } else if (error.stack) {
            console.error('Original Error Stack:', error.stack);
        }
    }

    if (res.headersSent) {
      return next(error);
    }

    res.status(error.statusCode).json(responseBody);
};

module.exports = errorHandler;