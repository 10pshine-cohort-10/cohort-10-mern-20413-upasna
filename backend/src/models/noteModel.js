
const db = require('../config/database');

/** @typedef {import('../types').NoteRow} NoteRow */
/** @typedef {import('../types').CreatedNote} CreatedNote */
/** @typedef {import('mysql2').ResultSetHeader} ResultSetHeader */
/** @typedef {import('mysql2').FieldPacket} FieldPacket */

// Create a new note
/**
 * @param {number} userId
 * @param {string} title
 * @param {string} content
 * @returns {Promise<CreatedNote>}
 */
const createNote = async (userId, title, content) => {
    try {
        const [result] = /** @type {[ResultSetHeader, FieldPacket[]]} */ (
            await db.execute(
                'INSERT INTO notes (user_id, title, content) VALUES (?, ?, ?)',
                [userId, title, content]
            )
        );

        return {
            id: result.insertId,
            user_id: userId,
            title,
            content
        };

    } catch (error) {
        throw new Error('Failed to create note.', {
            cause: error
        });
    }
};

// Get all notes belonging to a user
/**
 * @param {number} userId
 * @returns {Promise<NoteRow[]>}
 */
const getNotesByUser = async (userId) => {
    try {
        const [rows] = /** @type {[NoteRow[], FieldPacket[]]} */ (
            await db.execute(
                'SELECT * FROM notes WHERE user_id = ? ORDER BY updated_at DESC',
                [userId]
            )
        );

        return rows;

    } catch (error) {
        throw new Error('Failed to retrieve user notes.', {
            cause: error
        });
    }
};

// Get one note belonging to a user
/**
 * @param {string} noteId
 * @param {number} userId
 * @returns {Promise<NoteRow | undefined>}
 */
const getNoteById = async (noteId, userId) => {
    try {
        const [rows] = /** @type {[NoteRow[], FieldPacket[]]} */ (
            await db.execute(
                'SELECT * FROM notes WHERE id = ? AND user_id = ?',
                [noteId, userId]
            )
        );

        return rows[0];

    } catch (error) {
        throw new Error('Failed to retrieve note.', {
            cause: error
        });
    }
};

// Update a note
/**
 * @param {string} noteId
 * @param {number} userId
 * @param {string} title
 * @param {string} content
 * @returns {Promise<boolean>}
 */
const updateNote = async (noteId, userId, title, content) => {
    try {
        const [result] = /** @type {[ResultSetHeader, FieldPacket[]]} */ (
            await db.execute(
                `UPDATE notes
                 SET title = ?, content = ?
                 WHERE id = ? AND user_id = ?`,
                [title, content, noteId, userId]
            )
        );

        return result.affectedRows > 0;

    } catch (error) {
        throw new Error('Failed to update note.', {
            cause: error
        });
    }
};

// Delete a note
/**
 * @param {string} noteId
 * @param {number} userId
 * @returns {Promise<boolean>}
 */
const deleteNote = async (noteId, userId) => {
    try {
        const [result] = /** @type {[ResultSetHeader, FieldPacket[]]} */ (
            await db.execute(
                'DELETE FROM notes WHERE id = ? AND user_id = ?',
                [noteId, userId]
            )
        );

        return result.affectedRows > 0;

    } catch (error) {
        throw new Error('Failed to delete note.', {
            cause: error
        });
    }
};

module.exports = {
    createNote,
    getNotesByUser,
    getNoteById,
    updateNote,
    deleteNote
};
