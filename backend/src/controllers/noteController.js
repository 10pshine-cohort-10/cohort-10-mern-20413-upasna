const noteService = require('../services/noteService');

/** @typedef {import('express').Response} Response */
/** @typedef {import('express').NextFunction} NextFunction */
/** @typedef {import('../types').NoteBody} NoteBody */
/** @typedef {import('../types').NoteParams} NoteParams */

/**
 * Parse only canonical, positive, safe integer IDs.
 * @param {string} value
 * @returns {number | undefined}
 */
function parseNoteId(value) {
    const id = Number(value);

    return Number.isSafeInteger(id) && id > 0 && String(id) === value
        ? id
        : undefined;
}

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

        const noteId = parseNoteId(req.params.id);

        if (noteId === undefined) {
            req.log.warn({
                event: 'note_retrieval_failed',
                userId: req.user.id,
                reason: 'invalid_note_id'
            }, 'Invalid note ID');

            return res.status(400).json({
                success: false,
                message: 'Invalid note ID.'
            });
        }

        const result = await noteService.getSingleNote(
            String(noteId),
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

        const noteId = parseNoteId(req.params.id);

        if (noteId === undefined) {
            req.log.warn({
                event: 'note_update_failed',
                userId: req.user.id,
                reason: 'invalid_note_id'
            }, 'Invalid note ID');

            return res.status(400).json({
                success: false,
                message: 'Invalid note ID.'
            });
        }

        const result = await noteService.editNote(
            String(noteId),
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

        req.log.info({
            event: 'note_updated',
            userId: req.user.id,
            noteId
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

        const noteId = parseNoteId(req.params.id);

        if (noteId === undefined) {
            req.log.warn({
                event: 'note_deletion_failed',
                userId: req.user.id,
                reason: 'invalid_note_id'
            }, 'Invalid note ID');

            return res.status(400).json({
                success: false,
                message: 'Invalid note ID.'
            });
        }

        const result = await noteService.removeNote(
            String(noteId),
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

        req.log.info({
            event: 'note_deleted',
            userId: req.user.id,
            noteId
        }, 'Note deleted successfully');

        return res.status(200).json({
            success: true,
            message: 'Note deleted successfully!'
        });

    } catch (error) {
        next(error);
    }
};

// Set a note's pin status
/**
 * @param {import('express').Request<NoteParams, {}, NoteBody>} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {Promise<Response | void>}
 */
const setNotePinned = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Please log in first.'
            });
        }

        const noteId = parseNoteId(req.params.id);

        if (noteId === undefined) {
            req.log.warn({
                event: 'note_pin_failed',
                userId: req.user.id,
                reason: 'invalid_note_id'
            }, 'Invalid note ID');

            return res.status(400).json({
                success: false,
                message: 'Invalid note ID.'
            });
        }

        const result = await noteService.setNotePinned(
            String(noteId),
            req.user.id,
            req.body
        );

        if (result.kind === 'invalid') {
            req.log.warn({
                event: 'note_pin_failed',
                userId: req.user.id,
                reason: 'invalid_input'
            }, 'Note pin change rejected');

            return res.status(400).json({
                success: false,
                message: result.message
            });
        }

        if (result.kind === 'notFound') {
            req.log.warn({
                event: 'note_pin_failed',
                userId: req.user.id,
                reason: 'not_found_or_not_owned'
            }, 'Note pin change rejected');

            return res.status(404).json({
                success: false,
                message: result.message
            });
        }

        req.log.info({
            event: 'note_pin_changed',
            userId: req.user.id,
            noteId
        }, 'Note pin status changed successfully');

        return res.status(200).json({
            success: true,
            message: 'Note pin status changed successfully!'
        });

    } catch (error) {
        next(error);
    }
};

// Set a note's category and tags
/**
 * @param {import('express').Request<NoteParams, {}, NoteBody>} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {Promise<Response | void>}
 */
const setNoteOrganization = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Please log in first.'
            });
        }

        const noteId = parseNoteId(req.params.id);

        if (noteId === undefined) {
            req.log.warn({
                event: 'note_organization_failed',
                userId: req.user.id,
                reason: 'invalid_note_id'
            }, 'Invalid note ID');

            return res.status(400).json({
                success: false,
                message: 'Invalid note ID.'
            });
        }

        const result = await noteService.setNoteOrganization(
            String(noteId),
            req.user.id,
            req.body
        );

        if (result.kind === 'invalid') {
            req.log.warn({
                event: 'note_organization_failed',
                userId: req.user.id,
                reason: 'invalid_input'
            }, 'Note organization change rejected');

            return res.status(400).json({
                success: false,
                message: result.message
            });
        }

        if (result.kind === 'notFound') {
            req.log.warn({
                event: 'note_organization_failed',
                userId: req.user.id,
                reason: 'not_found_or_not_owned'
            }, 'Note organization change rejected');

            return res.status(404).json({
                success: false,
                message: result.message
            });
        }

        req.log.info({
            event: 'note_organization_changed',
            userId: req.user.id,
            noteId
        }, 'Note organization changed successfully');

        return res.status(200).json({
            success: true,
            message: 'Note organization changed successfully!'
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
    removeNote,
    setNotePinned,
    setNoteOrganization
};
