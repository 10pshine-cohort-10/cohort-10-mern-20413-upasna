
const noteModel = require('../models/noteModel');

/** @typedef {import('express').Response} Response */
/** @typedef {import('express').NextFunction} NextFunction */
/** @typedef {import('../types').NoteBody} NoteBody */
/** @typedef {import('../types').NoteParams} NoteParams */

// Create a new note
/**
 * @param {import('express').Request<{}, {}, NoteBody>} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {Promise<Response | void>}
 */
const createNote = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Please log in first.'
            });
        }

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
/**
 * @param {import('express').Request} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {Promise<Response | void>}
 */
const getAllNotes = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Please log in first.'
            });
        }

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
/**
 * @param {import('express').Request<NoteParams>} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {Promise<Response | void>}
 */
const getSingleNote = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Please log in first.'
            });
        }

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
/**
 * @param {import('express').Request<NoteParams, {}, NoteBody>} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {Promise<Response | void>}
 */
const editNote = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Please log in first.'
            });
        }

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
/**
 * @param {import('express').Request<NoteParams>} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {Promise<Response | void>}
 */
const removeNote = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Please log in first.'
            });
        }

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
