const db = require('../config/database');

/** @typedef {import('mysql2').RowDataPacket & {id: number, name: string, email: string, password: string, created_at: Date}} AccountRow */
/** @typedef {import('mysql2').ResultSetHeader} ResultSetHeader */
/** @typedef {import('mysql2').FieldPacket} FieldPacket */

/** @param {number} userId @returns {Promise<AccountRow | undefined>} */
async function getAccount(userId) {
    try {
        const [rows] = /** @type {[AccountRow[], FieldPacket[]]} */ (
            await db.execute('SELECT id, name, email, password, created_at FROM users WHERE id = ?', [userId])
        );
        return rows[0];
    } catch (error) {
        throw new Error('Failed to retrieve profile.', { cause: error });
    }
}

/** @param {string} sql @param {(string | number)[]} values */
async function writeAccount(sql, values) {
    try {
        const [result] = /** @type {[ResultSetHeader, FieldPacket[]]} */ (
            await db.execute(sql, values)
        );
        return result.affectedRows > 0;
    } catch (error) {
        throw new Error('Failed to update profile.', { cause: error });
    }
}

/** @param {number} userId @param {string} name @param {string} email @param {string} expectedHash */
function updateIdentity(userId, name, email, expectedHash) {
    return writeAccount('UPDATE users SET name = ?, email = ? WHERE id = ? AND CAST(password AS BINARY) = CAST(? AS BINARY)',
        [name, email, userId, expectedHash]);
}

/** @param {number} userId @param {string} newHash @param {string} expectedHash */
function updatePassword(userId, newHash, expectedHash) {
    return writeAccount('UPDATE users SET password = ? WHERE id = ? AND CAST(password AS BINARY) = CAST(? AS BINARY)',
        [newHash, userId, expectedHash]);
}

module.exports = { getAccount, updateIdentity, updatePassword };
