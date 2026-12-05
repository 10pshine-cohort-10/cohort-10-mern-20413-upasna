
const db = require('../config/database');

// Find a user by email
const findUserByEmail = async (email) => {
    try {
        const [rows] = await db.execute(
            'SELECT id, name, email, password FROM users WHERE email = ?',
            [email]
        );

        return rows[0];

    } catch (error) {
        throw new Error('Failed to find user by email.', {
            cause: error
        });
    }
};

// Create a new user
const createUser = async (name, email, hashedPassword) => {
    try {
        const [result] = await db.execute(
            'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
            [name, email, hashedPassword]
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
 