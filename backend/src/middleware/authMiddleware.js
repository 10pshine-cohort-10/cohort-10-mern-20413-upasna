
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/jwt');

/**
 * Authentication middleware
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {import('express').Response | void}
 */
const authMiddleware = (req, res, next) => {
    try {
        // Get token from Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Please log in first.'
            });
        }

        // Extract token
        const token = authHeader.split(' ')[1];

        // Verify token using validated JWT secret
        const decoded = jwt.verify(token, jwtSecret, {
            algorithms: ['HS256']
        });

        // Validate decoded JWT user information
        if (
            typeof decoded !== 'object' ||
            decoded === null ||
            typeof decoded.id !== 'number' ||
            !Number.isSafeInteger(decoded.id) ||
            decoded.id <= 0 ||
            typeof decoded.email !== 'string' ||
            !decoded.email.trim()
        ) {
            return res.status(401).json({
                success: false,
                message: 'Invalid or expired token.'
            });
        }

        // Store validated authenticated user information
        req.user = {
            id: decoded.id,
            email: decoded.email
        };

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired token.'
        });
    }

    // Allow authenticated request to continue
    next();
};

module.exports = authMiddleware;
