require('dotenv').config();

const express = require('express');
const cors = require('cors');
const pino = require('pino');
const { pinoHttp } = require('pino-http');

const authRoutes = require('./routes/authRoutes');
const noteRoutes = require('./routes/noteRoutes');
// Create Express application
const app = express();
app.disable('x-powered-by');

// Configure Pino logger
const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    redact: {
        paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.headers["x-api-key"]',
            'res.headers["set-cookie"]',
            'req.query',
            'req.url'
        ],
        censor: '[REDACTED]'
    }
});

// Known safe application error messages
const safeErrorMessages = new Set([
    'Failed to find user by email.',
    'Failed to create user.',
    'Failed to create note.',
    'Failed to retrieve user notes.',
    'Failed to retrieve note.',
    'Failed to update note.',
    'Failed to delete note.',
    'Failed to change note pin status.',
    'Failed to organize note.',
    'Failed to retrieve profile.',
    'Failed to update profile.'
]);

// Known database error codes
const safeDatabaseCodes = new Set([
    'ER_DUP_ENTRY',
    'ER_ACCESS_DENIED_ERROR',
    'ER_BAD_DB_ERROR',
    'ER_NO_SUCH_TABLE',
    'ER_BAD_FIELD_ERROR',
    'ER_DATA_TOO_LONG',
    'ER_LOCK_DEADLOCK',
    'ER_LOCK_WAIT_TIMEOUT',
    'ER_NO_REFERENCED_ROW_2',
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEDOUT',
    'PROTOCOL_CONNECTION_LOST'
]);

/**
 * Extract sanitized exception information.
 * @param {unknown} error
 */
const sanitizeException = (error) => {
    if (!(error instanceof Error)) {
        return {
            message: 'Unrecognized exception.'
        };
    }

    const message = safeErrorMessages.has(error.message)
        ? error.message
        : 'Internal operation failed.';

    const code =
        'code' in error &&
        typeof error.code === 'string' &&
        safeDatabaseCodes.has(error.code)
            ? error.code
            : undefined;

    const errno =
        'errno' in error &&
        typeof error.errno === 'number' &&
        Number.isInteger(error.errno)
            ? error.errno
            : undefined;

    // Retain known application stack locations only.
    // Exclude raw messages and absolute filesystem paths.
    const stackFrames = [];

    for (const line of (error.stack || '').split('\n')) {
        const match = line.trim().match(
            /[\\/]src[\\/](models[\\/](?:userModel|noteModel|profileModel)\.js|controllers[\\/](?:authController|noteController|profileController)\.js|middleware[\\/]authMiddleware\.js|config[\\/](?:database|jwt)\.js|server\.js):(\d+):(\d+)\)?$/
        );

        if (match) {
            stackFrames.push(
                'src/' +
                match[1].replace(/\\/g, '/') +
                ':' + match[2] +
                ':' + match[3]
            );
        }
    }

    return {
        message,
        code,
        errno,
        stackFrames
    };
};
// Application middleware
app.use(pinoHttp({ logger }));

const allowedOrigins = [
    process.env.FRONTEND_ORIGIN || 'http://localhost:5173'
];

app.use(cors({
    origin: allowedOrigins
}));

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

    const requestLogger = req.log || logger;

    // Log sanitized exception information
    requestLogger.error({
        method: req.method,
        path: req.path,
        statusCode,
        errorType:
            errorType === 'entity.parse.failed'
                ? errorType
                : 'RequestError',
        exception: sanitizeException(err),
        cause:
            err instanceof Error && err.cause !== undefined
                ? sanitizeException(err.cause)
                : undefined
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
