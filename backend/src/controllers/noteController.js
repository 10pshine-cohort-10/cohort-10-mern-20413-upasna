
const noteModel = require('../models/noteModel');

// Create a new note
const createNote = async (req, res, next) => {
    try {
        const { title, content } = req.body || {};

        if (typeof title !== 'string' || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Note title is required.'
            });
        }

        if (content !== undefined && typeof content !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'Note content must be a string.'
            });
        }

        const note = await noteModel.createNote(
            req.user.id,
            title.trim(),
            content || ''
        );

        return res.status(201).json({
            success: true,
            message: 'Note created successfully!',
            note
        });

    } catch (error) {
        next(error);
    }
};

// Get all notes of logged-in user
const getAllNotes = async (req, res, next) => {
    try {
        const notes = await noteModel.getNotesByUser(req.user.id);

        return res.status(200).json({
            success: true,
            count: notes.length,
            notes
        });

    } catch (error) {
        next(error);
    }
};

// Get a single note
const getSingleNote = async (req, res, next) => {
    try {
        const note = await noteModel.getNoteById(
            req.params.id,
            req.user.id
        );

        if (!note) {
            return res.status(404).json({
                success: false,
                message: 'Note not found.'
            });
        }

        return res.status(200).json({
            success: true,
            note
        });

    } catch (error) {
        next(error);
    }
};

// Update a note
const editNote = async (req, res, next) => {
    try {
        const { title, content } = req.body || {};

        if (typeof title !== 'string' || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Note title is required.'
            });
        }

        if (content !== undefined && typeof content !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'Note content must be a string.'
            });
        }

        const updated = await noteModel.updateNote(
            req.params.id,
            req.user.id,
            title.trim(),
            content || ''
        );

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: 'Note not found.'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Note updated successfully!'
        });

    } catch (error) {
        next(error);
    }
};

// Delete a note
const removeNote = async (req, res, next) => {
    try {
        const deleted = await noteModel.deleteNote(
            req.params.id,
            req.user.id
        );

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: 'Note not found.'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Note deleted successfully!'
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    createNote,
    getAllNotes,
    getSingleNote,
    editNote,
    removeNote
};
