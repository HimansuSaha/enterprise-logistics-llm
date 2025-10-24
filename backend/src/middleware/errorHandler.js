// Error handling middleware
const winston = require('winston');
const { metrics } = require('../utils/monitoring/metrics');

const logger = winston.createLogger({
    level: 'error',
    format: winston.format.json(),
    transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: 'logs/error.log', level: 'error' })
    ]
});

/**
 * Custom error class
 */
class AppError extends Error {
    constructor(message, statusCode = 500, details = null) {
        super(message);
        this.statusCode = statusCode;
        this.details = details;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Async handler wrapper to catch errors
 */
function asyncHandler(fn) {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}

/**
 * Global error handler middleware
 */
function errorHandler(err, req, res, next) {
    let error = { ...err };
    error.message = err.message;
    error.statusCode = err.statusCode || 500;

    // Log error
    logger.error('Error occurred', {
        message: error.message,
        statusCode: error.statusCode,
        path: req.path,
        method: req.method,
        ip: req.ip,
        userId: req.user?.id,
        stack: err.stack
    });

    // PostgreSQL errors
    if (err.code === '23505') {
        error.message = 'Duplicate entry found';
        error.statusCode = 409;
    }

    if (err.code === '23503') {
        error.message = 'Referenced resource not found';
        error.statusCode = 404;
    }

    if (err.code === '22P02') {
        error.message = 'Invalid input format';
        error.statusCode = 400;
    }

    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        error.message = 'Invalid token';
        error.statusCode = 401;
    }

    if (err.name === 'TokenExpiredError') {
        error.message = 'Token expired';
        error.statusCode = 401;
    }

    // Validation errors
    if (err.name === 'ValidationError') {
        error.message = 'Validation failed';
        error.statusCode = 400;
    }

    // Development vs Production
    const isDevelopment = process.env.NODE_ENV === 'development';

    const errorResponse = {
        error: error.message,
        statusCode: error.statusCode,
        ...(error.details && { details: error.details }),
        ...(isDevelopment && { stack: err.stack })
    };

    res.status(error.statusCode).json(errorResponse);
}

/**
 * 404 handler
 */
function notFoundHandler(req, res, next) {
    const error = new AppError(`Route not found: ${req.originalUrl}`, 404);
    next(error);
}

/**
 * Unhandled rejection handler
 */
function handleUnhandledRejection() {
    process.on('unhandledRejection', (err) => {
        logger.error('Unhandled Rejection:', err);
        // Gracefully shutdown
        process.exit(1);
    });
}

/**
 * Uncaught exception handler
 */
function handleUncaughtException() {
    process.on('uncaughtException', (err) => {
        logger.error('Uncaught Exception:', err);
        // Gracefully shutdown
        process.exit(1);
    });
}

module.exports = {
    AppError,
    asyncHandler,
    errorHandler,
    notFoundHandler,
    handleUnhandledRejection,
    handleUncaughtException
};
