
const db = require('../config/database');

// Create a new note
const createNote = async (userId, title, content) => {
    const [result] = await db.execute(
        'INSERT INTO notes (user_id, title, content) VALUES (?, ?, ?)',
        [userId, title, content]
    );

    return {
        id: result.insertId,
        user_id: userId,
        title,
        content
    };
};

// Get all notes belonging to a user
const getNotesByUser = async (userId) => {
    const [rows] = await db.execute(
        'SELECT * FROM notes WHERE user_id = ? ORDER BY updated_at DESC',
        [userId]
    );

    return rows;
};

// Get one note belonging to a user
const getNoteById = async (noteId, userId) => {
    const [rows] = await db.execute(
        'SELECT * FROM notes WHERE id = ? AND user_id = ?',
        [noteId, userId]
    );

    return rows[0];
};

// Update a note
const updateNote = async (noteId, userId, title, content) => {
    const [result] = await db.execute(
        `UPDATE notes
         SET title = ?, content = ?
         WHERE id = ? AND user_id = ?`,
        [title, content, noteId, userId]
    );

    return result.affectedRows > 0;
};

// Delete a note
const deleteNote = async (noteId, userId) => {
    const [result] = await db.execute(
        'DELETE FROM notes WHERE id = ? AND user_id = ?',
        [noteId, userId]
    );

    return result.affectedRows > 0;
};

module.exports = {
    createNote,
    getNotesByUser,
    getNoteById,
    updateNote,
    deleteNote
};
