
const db = require('../config/database');

// Find a user by email
const findUserByEmail = async (email) => {
    const [rows] = await db.execute(
        'SELECT id, name, email, password FROM users WHERE email = ?',
        [email]
    );

    return rows[0];
};

// Create a new user
const createUser = async (name, email, hashedPassword) => {
    const [result] = await db.execute(
        'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
        [name, email, hashedPassword]
    );

    return {
        id: result.insertId,
        name,
        email
    };
};

module.exports = {
    findUserByEmail,
    createUser
};
