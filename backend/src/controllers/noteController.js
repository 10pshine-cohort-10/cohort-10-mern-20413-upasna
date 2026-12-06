
const noteService = require('../services/noteService');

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

        const result = await noteService.createNote(
            req.user.id,
            req.body
        );

        if (result.kind === 'invalid') {
            req.log.warn({
                event: 'note_creation_failed',
                userId: req.user.id,
                reason: 'invalid_input'
            }, 'Note creation rejected');

            return res.status(400).json({
                success: false,
                message: result.message
            });
        }

        req.log.info({
            event: 'note_created',
            userId: req.user.id,
            noteId: result.note.id
        }, 'Note created successfully');

        return res.status(201).json({
            success: true,
            message: 'Note created successfully!',
            note: result.note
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

        const notes = await noteService.getAllNotes(req.user.id);

        req.log.info({
            event: 'notes_retrieved',
            userId: req.user.id,
            noteCount: notes.length
        }, 'User notes retrieved successfully');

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

        const result = await noteService.getSingleNote(
            req.params.id,
            req.user.id
        );

        if (result.kind === 'notFound') {
            req.log.warn({
                event: 'note_retrieval_failed',
                userId: req.user.id,
                reason: 'not_found_or_not_owned'
            }, 'Note retrieval rejected');

            return res.status(404).json({
                success: false,
                message: result.message
            });
        }

        req.log.info({
            event: 'note_retrieved',
            userId: req.user.id,
            noteId: result.note.id
        }, 'Note retrieved successfully');

        return res.status(200).json({
            success: true,
            note: result.note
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

        const result = await noteService.editNote(
            req.params.id,
            req.user.id,
            req.body
        );

        if (result.kind === 'invalid') {
            req.log.warn({
                event: 'note_update_failed',
                userId: req.user.id,
                reason: 'invalid_input'
            }, 'Note update rejected');

            return res.status(400).json({
                success: false,
                message: result.message
            });
        }

        if (result.kind === 'notFound') {
            req.log.warn({
                event: 'note_update_failed',
                userId: req.user.id,
                reason: 'not_found_or_not_owned'
            }, 'Note update rejected');

            return res.status(404).json({
                success: false,
                message: result.message
            });
        }

        const noteId = Number(req.params.id);

        req.log.info({
            event: 'note_updated',
            userId: req.user.id,
            noteId: Number.isSafeInteger(noteId) && noteId > 0
                ? noteId
                : undefined
        }, 'Note updated successfully');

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

        const result = await noteService.removeNote(
            req.params.id,
            req.user.id
        );

        if (result.kind === 'notFound') {
            req.log.warn({
                event: 'note_deletion_failed',
                userId: req.user.id,
                reason: 'not_found_or_not_owned'
            }, 'Note deletion rejected');

            return res.status(404).json({
                success: false,
                message: result.message
            });
        }

        const noteId = Number(req.params.id);

        req.log.info({
            event: 'note_deleted',
            userId: req.user.id,
            noteId: Number.isSafeInteger(noteId) && noteId > 0
                ? noteId
                : undefined
        }, 'Note deleted successfully');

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
