
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const pino = require('pino');
const { pinoHttp } = require('pino-http');

const authRoutes = require('./routes/authRoutes');
const noteRoutes = require('./routes/noteRoutes');

// Create Express application
const app = express();

// Configure Pino logger
const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    redact: {
        paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'res.headers["set-cookie"]'
        ],
        censor: '[REDACTED]'
    }
});

// Application middleware
app.use(pinoHttp({ logger }));
app.use(cors());
app.use(express.json());

// Authentication routes
app.use('/api/auth', authRoutes);

// Notes routes
app.use('/api/notes', noteRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Notes App Backend is running!'
    });
});

// Handle unknown routes
app.use((req, res) => {
    req.log.warn({
        method: req.method,
        path: req.path
    }, 'Route not found');

    res.status(404).json({
        success: false,
        message: 'Requested endpoint not found.'
    });
});

/**
 * Global exception handling middleware
 * @param {unknown} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {import('express').Response | void}
 */
const errorHandler = (err, req, res, next) => {
    const details =
        typeof err === 'object' && err !== null
            ? err
            : {};

    const status =
        ('status' in details && details.status) ||
        ('statusCode' in details && details.statusCode) ||
        500;

    const statusCode =
        typeof status === 'number' &&
        Number.isInteger(status) &&
        status >= 400 &&
        status <= 599
            ? status
            : 500;

    const errorType =
        'type' in details && typeof details.type === 'string'
            ? details.type
            : undefined;

    const errorName =
        'name' in details && typeof details.name === 'string'
            ? details.name
            : 'Error';

    const requestLogger = req.log || logger;

    requestLogger.error({
        errorType: errorType || errorName,
        statusCode
    }, 'Request failed');

    if (res.headersSent) {
        return next(err);
    }

    let message = 'Something went wrong. Please try again.';

    if (errorType === 'entity.parse.failed') {
        message = 'Invalid JSON request body.';
    } else if (statusCode === 413) {
        message = 'Request body is too large.';
    } else if (statusCode === 400) {
        message = 'Invalid request.';
    } else if (statusCode === 404) {
        message = 'Requested resource not found.';
    }

    return res.status(statusCode).json({
        success: false,
        message
    });
};

// Register global exception middleware
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;

if (require.main === module) {
    app.listen(PORT, () => {
        logger.info(`Server running on port ${PORT}`);
    });
}

// Export application for automated testing
module.exports = app;
