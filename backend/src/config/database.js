const mysql = require('mysql2/promise');
require('dotenv').config();

// Convert database port into a number
const dbPort = Number(process.env.DB_PORT || 3306);

// Validate database port
if (
    !Number.isInteger(dbPort) ||
    dbPort < 1 ||
    dbPort > 65535
) {
    throw new Error('DB_PORT must be a valid port number.');
}

// Create MySQL connection pool
/** @type {import('mysql2/promise').Pool} */
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: dbPort,
    // Count matched rows even when an update does not change a value.
    flags: ['FOUND_ROWS'],
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

module.exports = db;
