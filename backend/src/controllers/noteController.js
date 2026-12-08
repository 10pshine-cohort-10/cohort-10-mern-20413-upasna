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

/** @typedef {import('express').Request<NoteParams, {}, NoteBody>} NoteRequest */
/** @typedef {{kind: 'invalid' | 'notFound', message: string} | {kind: 'success', note?: import('../types').NoteRow}} NoteResult */
/** @typedef {(req: NoteRequest, res: Response, next: NextFunction) => Promise<Response | void>} NoteHandler */
/**
 * @typedef {object} NoteOperation
 * @property {string} failureEvent
 * @property {string} successEvent
 * @property {string} rejectionMessage
 * @property {string} successMessage
 * @property {(id: string, owner: number, body: NoteBody) => Promise<NoteResult>} run
 */

/**
 * Share authentication, ID validation, service result handling and logging
 * across operations on an existing note.
 * @param {NoteOperation} operation
 * @returns {NoteHandler}
 */
function makeNoteHandler(operation) {
    return async (req, res, next) => {
        try {
            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: 'Access denied. Please log in first.'
                });
            }

            const userId = req.user.id;
            const noteId = parseNoteId(req.params.id);

            if (noteId === undefined) {
                req.log.warn({
                    event: operation.failureEvent,
                    userId,
                    reason: 'invalid_note_id'
                }, 'Invalid note ID');

                return res.status(400).json({
                    success: false,
                    message: 'Invalid note ID.'
                });
            }

            const result = await operation.run(
                String(noteId), userId, req.body
            );

            if (result.kind !== 'success') {
                const invalid = result.kind === 'invalid';

                req.log.warn({
                    event: operation.failureEvent,
                    userId,
                    reason: invalid ? 'invalid_input' : 'not_found_or_not_owned'
                }, operation.rejectionMessage);

                return res.status(invalid ? 400 : 404).json({
                    success: false,
                    message: result.message
                });
            }

            req.log.info({
                event: operation.successEvent,
                userId,
                noteId: result.note?.id ?? noteId
            }, operation.successMessage);

            return res.status(200).json(result.note
                ? { success: true, note: result.note }
                : { success: true, message: operation.successMessage + '!' });

        } catch (error) {
            next(error);
        }
    };
}

const getSingleNote = makeNoteHandler({
    failureEvent: 'note_retrieval_failed',
    successEvent: 'note_retrieved',
    rejectionMessage: 'Note retrieval rejected',
    successMessage: 'Note retrieved successfully',
    run: (id, owner) => noteService.getSingleNote(id, owner)
});

const editNote = makeNoteHandler({
    failureEvent: 'note_update_failed',
    successEvent: 'note_updated',
    rejectionMessage: 'Note update rejected',
    successMessage: 'Note updated successfully',
    run: (id, owner, body) => noteService.editNote(id, owner, body)
});

const removeNote = makeNoteHandler({
    failureEvent: 'note_deletion_failed',
    successEvent: 'note_deleted',
    rejectionMessage: 'Note deletion rejected',
    successMessage: 'Note deleted successfully',
    run: (id, owner) => noteService.removeNote(id, owner)
});

const setNotePinned = makeNoteHandler({
    failureEvent: 'note_pin_failed',
    successEvent: 'note_pin_changed',
    rejectionMessage: 'Note pin change rejected',
    successMessage: 'Note pin status changed successfully',
    run: (id, owner, body) => noteService.setNotePinned(id, owner, body)
});

const setNoteOrganization = makeNoteHandler({
    failureEvent: 'note_organization_failed',
    successEvent: 'note_organization_changed',
    rejectionMessage: 'Note organization change rejected',
    successMessage: 'Note organization changed successfully',
    run: (id, owner, body) => noteService.setNoteOrganization(id, owner, body)
});

module.exports = {
    createNote,
    getAllNotes,
    getSingleNote,
    editNote,
    removeNote,
    setNotePinned,
    setNoteOrganization
};
