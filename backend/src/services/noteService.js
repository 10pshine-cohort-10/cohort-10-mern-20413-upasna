const noteModel = require('../models/noteModel');
const { validateOrganization } = require('./noteOrganization');

/** @typedef {import('../types').NoteBody} NoteBody */
/** @typedef {import('../types').NoteRow} NoteRow */
/** @typedef {import('../types').CreatedNote} CreatedNote */

const MAX_TITLE_LENGTH = 255;

/**
 * @typedef {(
 *     { kind: 'invalid', message: string } |
 *     { kind: 'success', title: string, content: string }
 * )} ValidationResult
 */

/**
 * Validate and normalize note input.
 * @param {NoteBody} body
 * @returns {ValidationResult}
 */
const validateNote = (body) => {
    const { title, content } = body || {};

    if (typeof title !== 'string' || !title.trim()) {
        return {
            kind: 'invalid',
            message: 'Note title is required.'
        };
    }

    const cleanTitle = title.trim();

    // Match the database title column limit
    if (Array.from(cleanTitle).length > MAX_TITLE_LENGTH) {
        return {
            kind: 'invalid',
            message: 'Note title must not exceed 255 characters.'
        };
    }

    if (content !== undefined && typeof content !== 'string') {
        return {
            kind: 'invalid',
            message: 'Note content must be a string.'
        };
    }

    return {
        kind: 'success',
        title: cleanTitle,
        content: content || ''
    };
};

/**
 * @typedef {(
 *     { kind: 'invalid', message: string } |
 *     { kind: 'success', note: CreatedNote }
 * )} CreateResult
 */

/**
 * @typedef {(
 *     { kind: 'notFound', message: string } |
 *     { kind: 'success', note: NoteRow }
 * )} GetResult
 */

/**
 * @typedef {(
 *     { kind: 'invalid', message: string } |
 *     { kind: 'notFound', message: string } |
 *     { kind: 'success' }
 * )} UpdateResult
 */

/**
 * @typedef {(
 *     { kind: 'notFound', message: string } |
 *     { kind: 'success' }
 * )} DeleteResult
 */

// Create a new note
/**
 * @param {number} userId
 * @param {NoteBody} body
 * @returns {Promise<CreateResult>}
 */
const createNote = async (userId, body) => {
    try {
        const validated = validateNote(body);

        if (validated.kind === 'invalid') {
            return validated;
        }

        const labels = validateOrganization(
            body?.category === undefined ? null : body.category,
            body?.tags === undefined ? [] : body.tags
        );
        if (labels.kind === 'invalid') {
            return labels;
        }

        const note = await noteModel.createNote(
            userId,
            validated.title,
            validated.content,
            labels.organization
        );

        return {
            kind: 'success',
            note
        };

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note creation operation failed.', {
            cause: error
        });
    }
};

// Get all notes belonging to a user
/**
 * @param {number} userId
 * @returns {Promise<NoteRow[]>}
 */
const getAllNotes = async (userId) => {
    try {
        return await noteModel.getNotesByUser(userId);

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note retrieval operation failed.', {
            cause: error
        });
    }
};

// Get a single note belonging to a user
/**
 * @param {string} noteId
 * @param {number} userId
 * @returns {Promise<GetResult>}
 */
const getSingleNote = async (noteId, userId) => {
    try {
        const note = await noteModel.getNoteById(
            noteId,
            userId
        );

        if (!note) {
            return {
                kind: 'notFound',
                message: 'Note not found.'
            };
        }

        return {
            kind: 'success',
            note
        };

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note retrieval operation failed.', {
            cause: error
        });
    }
};

// Update a note
/**
 * @param {string} noteId
 * @param {number} userId
 * @param {NoteBody} body
 * @returns {Promise<UpdateResult>}
 */
const editNote = async (noteId, userId, body) => {
    try {
        const validated = validateNote(body);

        if (validated.kind === 'invalid') {
            return validated;
        }

        const updated = await noteModel.updateNote(
            noteId,
            userId,
            validated.title,
            validated.content
        );

        if (!updated) {
            return {
                kind: 'notFound',
                message: 'Note not found.'
            };
        }

        return {
            kind: 'success'
        };

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note update operation failed.', {
            cause: error
        });
    }
};

// Delete a note
/**
 * @param {string} noteId
 * @param {number} userId
 * @returns {Promise<DeleteResult>}
 */
const removeNote = async (noteId, userId) => {
    try {
        const deleted = await noteModel.deleteNote(
            noteId,
            userId
        );

        if (!deleted) {
            return {
                kind: 'notFound',
                message: 'Note not found.'
            };
        }

        return {
            kind: 'success'
        };

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note deletion operation failed.', {
            cause: error
        });
    }
};

// Validate and persist the requested pin status.
/**
 * @param {string} noteId
 * @param {number} userId
 * @param {NoteBody} body
 * @returns {Promise<UpdateResult>}
 */
const setNotePinned = async (noteId, userId, body) => {
    try {
        const pinned = body?.is_pinned;

        if (typeof pinned !== 'boolean') {
            return {
                kind: 'invalid',
                message: 'is_pinned must be a boolean.'
            };
        }

        const updated = await noteModel.setNotePinned(noteId, userId, pinned);

        if (!updated) {
            return {
                kind: 'notFound',
                message: 'Note not found.'
            };
        }

        return { kind: 'success' };
    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note pin operation failed.', { cause: error });
    }
};

// Validate and replace the organization metadata of an owned note.
/**
 * @param {string} noteId
 * @param {number} userId
 * @param {NoteBody} body
 * @returns {Promise<UpdateResult>}
 */
const setNoteOrganization = async (noteId, userId, body) => {
    try {
        const labels = validateOrganization(body?.category, body?.tags);
        if (labels.kind === 'invalid') {
            return labels;
        }
        const updated = await noteModel.setNoteOrganization(noteId, userId, labels.organization);
        return updated ? { kind: 'success' } : { kind: 'notFound', message: 'Note not found.' };
    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }
        throw new Error('Note organization operation failed.', { cause: error });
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
