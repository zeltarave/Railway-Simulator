const ApiError = require('../utils/ApiError');

const errorHandler = (err, req, res, next) => {
    let error = err;

    if (!(error instanceof ApiError)) {
        const statusCode = err.statusCode || (error.code == '23505' ? 409 : 500);
        const message = error.message || 'Internal Server Error';
        error = new ApiError(statusCode, message, false, err.stack);
    }

    let errorDetails;
    if (error.statusCode === 400 && error.message === 'Validation failed' && typeof error.stack === 'string') {
        try {
            const parsedStack = JSON.parse(error.stack);
            if (Array.isArray(parsedStack)) {
                 errorDetails = parsedStack;
            }
        } catch (e) {}
    }

    const response = {
        success: false,
        message: error.message,
        ...(errorDetails && { errors : errorDetails }),
        ...(process.env.NODE_ENV === 'development' && !errorDetails && { stack: error.stack }),
    };

    console.error(`[${new Date().toISOString()}] ERROR: ${error.statusCode} - ${error.message} - URL: ${req.originalUrl} - Method: ${req.method}`);
    if (process.env.NODE_ENV === 'development' && error.stack && !errorDetails) {
        console.error(error.stack);
    }

    res.status(error.statusCode).json(response);
};

module.exports = errorHandler;
