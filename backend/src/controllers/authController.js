
const authService = require('../services/authService');

/** @typedef {import('express').Response} Response */
/** @typedef {import('express').NextFunction} NextFunction */
/** @typedef {import('../types').RegisterBody} RegisterBody */
/** @typedef {import('../types').LoginBody} LoginBody */

// Register a new user
/**
 * @param {import('express').Request<{}, {}, RegisterBody>} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {Promise<Response | void>}
 */
const registerUser = async (req, res, next) => {
    try {
        const result = await authService.registerUser(req.body);

        if (result.kind === 'invalid') {
            req.log.warn({
                event: 'registration_failed',
                reason: 'invalid_input'
            }, 'Registration rejected');

            return res.status(400).json({
                success: false,
                message: result.message
            });
        }

        if (result.kind === 'conflict') {
            req.log.warn({
                event: 'registration_failed',
                reason: 'duplicate_email'
            }, 'Registration rejected');

            return res.status(409).json({
                success: false,
                message: result.message
            });
        }

        req.log.info({
            event: 'user_registered',
            userId: result.user.id
        }, 'User registered successfully');

        return res.status(201).json({
            success: true,
            message: 'Account registered successfully!',
            user: result.user
        });

    } catch (error) {
        next(error);
    }
};

// Login an existing user
/**
 * @param {import('express').Request<{}, {}, LoginBody>} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {Promise<Response | void>}
 */
const loginUser = async (req, res, next) => {
    try {
        const result = await authService.loginUser(req.body);

        if (result.kind === 'invalid') {
            req.log.warn({
                event: 'login_failed',
                reason: 'invalid_input'
            }, 'Login rejected');

            return res.status(400).json({
                success: false,
                message: result.message
            });
        }

        if (result.kind === 'unauthorized') {
            req.log.warn({
                event: 'login_failed',
                reason: 'invalid_credentials'
            }, 'Login rejected');

            return res.status(401).json({
                success: false,
                message: result.message
            });
        }

        req.log.info({
            event: 'user_logged_in',
            userId: result.user.id
        }, 'User logged in successfully');

        return res.status(200).json({
            success: true,
            message: 'Login successful!',
            token: result.token,
            user: result.user
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    registerUser,
    loginUser
};
