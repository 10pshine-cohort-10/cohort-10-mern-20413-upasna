
const db = require('../config/database');

/** @typedef {import('../types').UserRow} UserRow */
/** @typedef {import('../types').PublicUser} PublicUser */
/** @typedef {import('mysql2').ResultSetHeader} ResultSetHeader */

// Find a user by email
/**
 * @param {string} email
 * @returns {Promise<UserRow | undefined>}
 */
const findUserByEmail = async (email) => {
    try {
        const [rows] = /** @type {[UserRow[], import('mysql2').FieldPacket[]]} */ (
            await db.execute(
                'SELECT id, name, email, password FROM users WHERE email = ?',
                [email]
            )
        );

        return rows[0];

    } catch (error) {
        throw new Error('Failed to find user by email.', {
            cause: error
        });
    }
};

// Create a new user
/**
 * @param {string} name
 * @param {string} email
 * @param {string} hashedPassword
 * @returns {Promise<PublicUser>}
 */
const createUser = async (name, email, hashedPassword) => {
    try {
        const [result] = /** @type {[ResultSetHeader, import('mysql2').FieldPacket[]]} */ (
            await db.execute(
                'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
                [name, email, hashedPassword]
            )
        );

        return {
            id: result.insertId,
            name,
            email
        };

    } catch (error) {
        throw new Error('Failed to create user.', {
            cause: error
        });
    }
};

module.exports = {
    findUserByEmail,
    createUser
};
