
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');
const { jwtSecret } = require('../config/jwt');

/** @typedef {import('../types').RegisterBody} RegisterBody */
/** @typedef {import('../types').LoginBody} LoginBody */
/** @typedef {import('../types').PublicUser} PublicUser */

const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 150;

/**
 * Identify a MySQL duplicate-key error without assuming its type.
 * @param {unknown} error
 * @returns {boolean}
 */
function isDuplicateKeyError(error) {
    return typeof error === 'object' && error !== null &&
        'code' in error && error.code === 'ER_DUP_ENTRY';
}

/**
 * @typedef {(
 *     { kind: 'invalid', message: string } |
 *     { kind: 'conflict', message: string } |
 *     { kind: 'success', user: PublicUser }
 * )} RegisterResult
 */

/**
 * @typedef {(
 *     { kind: 'invalid', message: string } |
 *     { kind: 'unauthorized', message: string } |
 *     { kind: 'success', token: string, user: PublicUser }
 * )} LoginResult
 */

/**
 * Register a new user.
 * @param {RegisterBody} body
 * @returns {Promise<RegisterResult>}
 */
const registerUser = async (body) => {
    try {
        const { name, email, password } = body || {};

        if (
            typeof name !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string'
        ) {
            return {
                kind: 'invalid',
                message: 'Name, email, and password must be strings.'
            };
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanName) {
            return {
                kind: 'invalid',
                message: 'Name cannot be empty.'
            };
        }

        // Match the database name column limit
        if (Array.from(cleanName).length > MAX_NAME_LENGTH) {
            return {
                kind: 'invalid',
                message: 'Name must not exceed 100 characters.'
            };
        }

        // Match the database email column limit
        if (Array.from(cleanEmail).length > MAX_EMAIL_LENGTH) {
            return {
                kind: 'invalid',
                message: 'Email must not exceed 150 characters.'
            };
        }

        const emailParts = cleanEmail.split('@');
        const domain = emailParts[1] || '';
        const dotPosition = domain.indexOf('.', 1);

        if (
            emailParts.length !== 2 ||
            !emailParts[0] ||
            /\s/.test(cleanEmail) ||
            dotPosition === -1 ||
            dotPosition === domain.length - 1
        ) {
            return {
                kind: 'invalid',
                message: 'Please enter a valid email address.'
            };
        }

        if (password.length < 8) {
            return {
                kind: 'invalid',
                message: 'Password must be at least 8 characters long.'
            };
        }

        // Prevent bcrypt password truncation
        if (Buffer.byteLength(password, 'utf8') > 72) {
            return {
                kind: 'invalid',
                message: 'Password must not exceed 72 UTF-8 bytes.'
            };
        }

        const existingUser =
            await userModel.findUserByEmail(cleanEmail);

        if (existingUser) {
            return {
                kind: 'conflict',
                message: 'An account with this email already exists.'
            };
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        try {
            const newUser = await userModel.createUser(
                cleanName,
                cleanEmail,
                hashedPassword
            );

            return {
                kind: 'success',
                user: newUser
            };
        } catch (error) {
            // The email constraint also protects concurrent registrations.
            const cause = error instanceof Error ? error.cause : undefined;

            if (isDuplicateKeyError(error) || isDuplicateKeyError(cause)) {
                return {
                    kind: 'conflict',
                    message: 'An account with this email already exists.'
                };
            }

            throw error;
        }

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Registration operation failed.', {
            cause: error
        });
    }
};

/**
 * Authenticate an existing user.
 * @param {LoginBody} body
 * @returns {Promise<LoginResult>}
 */
const loginUser = async (body) => {
    try {
        const { email, password } = body || {};

        if (
            typeof email !== 'string' ||
            typeof password !== 'string'
        ) {
            return {
                kind: 'invalid',
                message: 'Email and password must be strings.'
            };
        }

        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail || !password) {
            return {
                kind: 'invalid',
                message: 'Email and password are required.'
            };
        }

        // Reject email values exceeding the database limit
        if (Array.from(cleanEmail).length > MAX_EMAIL_LENGTH) {
            return {
                kind: 'invalid',
                message: 'Email must not exceed 150 characters.'
            };
        }

        // Prevent bcrypt password truncation
        if (Buffer.byteLength(password, 'utf8') > 72) {
            return {
                kind: 'invalid',
                message: 'Password must not exceed 72 UTF-8 bytes.'
            };
        }

        const user = await userModel.findUserByEmail(cleanEmail);

        if (!user) {
            return {
                kind: 'unauthorized',
                message: 'Invalid email or password.'
            };
        }

        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordCorrect) {
            return {
                kind: 'unauthorized',
                message: 'Invalid email or password.'
            };
        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email
            },
            jwtSecret,
            {
                algorithm: 'HS256',
                expiresIn: '1d'
            }
        );

        return {
            kind: 'success',
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        };

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Login operation failed.', {
            cause: error
        });
    }
};

module.exports = {
    registerUser,
    loginUser
};
