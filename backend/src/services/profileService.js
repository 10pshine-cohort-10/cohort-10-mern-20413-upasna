const bcrypt = require('bcryptjs');
const model = require('../models/profileModel');

/** @typedef {{id: number, name: string, email: string, created_at: Date}} Profile */
/** @typedef {{kind: 'success', profile?: Profile} | {kind: 'invalid' | 'forbidden' | 'notFound' | 'conflict', message: string}} ProfileResult */

/** @param {unknown} body @returns {Record<string, unknown>} */
function fields(body) {
    return typeof body === 'object' && body !== null && !Array.isArray(body)
        ? /** @type {Record<string, unknown>} */ (body) : {};
}

/** @param {unknown} value @returns {value is string} */
function validPassword(value) {
    return typeof value === 'string' && value.length > 0 && Buffer.byteLength(value, 'utf8') <= 72;
}

/** @param {import('../models/profileModel').AccountRow} row @returns {Profile} */
function publicProfile(row) {
    return { id: row.id, name: row.name, email: row.email, created_at: row.created_at };
}

/** @param {unknown} error */
function isDuplicate(error) {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY';
}

/** @param {number} userId @returns {Promise<ProfileResult>} */
async function getProfile(userId) {
    const account = await model.getAccount(userId);
    return account ? { kind: 'success', profile: publicProfile(account) }
        : { kind: 'notFound', message: 'Account not found.' };
}

/** @param {unknown} body */
function validateIdentity(body) {
    const { name, email } = fields(body);
    if (typeof name !== 'string' || typeof email !== 'string') return undefined;
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const parts = cleanEmail.split('@');
    const domain = parts[1] || '';
    const dot = domain.indexOf('.', 1);
    if (!cleanName || Array.from(cleanName).length > 100 || Array.from(cleanEmail).length > 150 ||
        parts.length !== 2 || !parts[0] || /\s/.test(cleanEmail) || dot < 0 || dot === domain.length - 1) {
        return undefined;
    }
    return { name: cleanName, email: cleanEmail };
}

/**
 * @param {number} userId
 * @param {string} password
 * @returns {Promise<{kind: 'success', account: import('../models/profileModel').AccountRow} | {kind: 'notFound' | 'forbidden', message: string}>}
 */
async function verifyCurrentPassword(userId, password) {
    const account = await model.getAccount(userId);
    if (!account) return { kind: 'notFound', message: 'Account not found.' };
    if (!await bcrypt.compare(password, account.password)) {
        return { kind: 'forbidden', message: 'Current password is incorrect.' };
    }
    return { kind: 'success', account };
}

/** @param {number} userId @param {unknown} body @returns {Promise<ProfileResult>} */
async function updateProfile(userId, body) {
    const identity = validateIdentity(body);
    const { currentPassword } = fields(body);
    if (!identity || !validPassword(currentPassword)) {
        return { kind: 'invalid', message: 'Enter a valid name, email and current password.' };
    }
    const verified = await verifyCurrentPassword(userId, currentPassword);
    if (verified.kind !== 'success') return verified;
    const { account } = verified;
    try {
        const updated = await model.updateIdentity(userId, identity.name, identity.email, account.password);
        if (!updated) return { kind: 'conflict', message: 'Account changed. Please retry.' };
    } catch (error) {
        if (isDuplicate(error) || (error instanceof Error && isDuplicate(error.cause))) {
            return { kind: 'conflict', message: 'An account with this email already exists.' };
        }
        throw error;
    }
    return { kind: 'success', profile: { ...publicProfile(account), ...identity } };
}

/** @param {number} userId @param {unknown} body @returns {Promise<ProfileResult>} */
async function changePassword(userId, body) {
    const { currentPassword, newPassword } = fields(body);
    if (!validPassword(currentPassword) || !validPassword(newPassword) || newPassword.length < 8 || newPassword === currentPassword) {
        return { kind: 'invalid', message: 'Enter your current password and a different new password of at least 8 characters and at most 72 UTF-8 bytes.' };
    }
    const verified = await verifyCurrentPassword(userId, currentPassword);
    if (verified.kind !== 'success') return verified;
    const { account } = verified;
    const newHash = await bcrypt.hash(newPassword, 12);
    const updated = await model.updatePassword(userId, newHash, account.password);
    return updated ? { kind: 'success' }
        : { kind: 'conflict', message: 'Account changed. Please retry.' };
}

module.exports = { getProfile, updateProfile, changePassword };
