import { expect } from 'chai';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** @type {typeof import('../../src/controllers/noteController.js')} */
const noteController = require('../../src/controllers/noteController');

/** @type {typeof import('../../src/services/noteService.js')} */
const noteService = require('../../src/services/noteService');

/**
 * Construct a checked public note fixture.
 * @param {Pick<import('../../src/types/index.js').NoteRow, 'id' | 'user_id' | 'title' | 'content' | 'is_pinned' | 'category' | 'tags' | 'created_at' | 'updated_at'>} row
 * @returns {import('../../src/types/index.js').NoteRow}
 */
function asNoteRow(row) {
    return row;
}

const testUser = {
    id: 1,
    email: 'test@example.com'
};

const testNote = asNoteRow({
    id: 10,
    user_id: 1,
    title: 'Test Note',
    content: '<p>Test content</p>',
    is_pinned: /** @type {const} */ (0),
    category: null,
    tags: [],
    created_at: new Date('2026-01-01T00:00:00Z'),
    updated_at: new Date('2026-01-01T00:00:00Z')
});

const createdNote = {
    id: testNote.id,
    user_id: testNote.user_id,
    title: testNote.title,
    content: '<p>Test content</p>',
    is_pinned: /** @type {const} */ (0),
    category: null,
    tags: []
};

const noteBody = {
    title: 'Test Note',
    content: '<p>Test content</p>'
};

// Create mock Express request and response objects
function createContext(authenticated = true) {
    /** @type {Record<string, unknown>[]} */
    const logs = [];
    /** @type {unknown[]} */
    const errors = [];

    const req = {
        user: authenticated ? testUser : undefined,
        params: { id: '10' },
        body: /** @type {import('../../src/types/index.js').NoteBody} */ ({ ...noteBody }),

        log: {
            /** @param {Record<string, unknown>} data @param {string} message */
            info(data, message) {
                logs.push({
                    level: 'info',
                    ...data,
                    message
                });
            },

            /** @param {Record<string, unknown>} data @param {string} message */
            warn(data, message) {
                logs.push({
                    level: 'warn',
                    ...data,
                    message
                });
            }
        }
    };

    /** @type {import('../helpers/testDoubles.js').MockResponse} */
    const res = {
        statusCode: undefined,
        body: undefined,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(data) {
            this.body = data;
            return this;
        }
    };

    /** @param {unknown} [error] */
    const next = (error) => {
        errors.push(error);
    };

    return { req, res, next, logs, errors };
}

// Execute a controller with the mock context
/**
 * @param {keyof typeof noteController} method
 * @param {ReturnType<typeof createContext>} context
 */
async function executeController(method, context) {
    await noteController[method](
        /** @type {import('express').Request<import('../../src/types/index.js').NoteParams & Record<string, string>, {}, import('../../src/types/index.js').NoteBody>} */ (/** @type {unknown} */ (context.req)),
        /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
        context.next
    );
}

describe('Note Controller Unit Tests', function () {

    const originalMethods = {
        createNote: noteService.createNote,
        getAllNotes: noteService.getAllNotes,
        getSingleNote: noteService.getSingleNote,
        editNote: noteService.editNote,
        removeNote: noteService.removeNote,
        setNotePinned: noteService.setNotePinned,
        setNoteOrganization: noteService.setNoteOrganization
    };

    beforeEach(function () {
        // Prevent unexpected real service operations
        for (const method of /** @type {(keyof typeof originalMethods)[]} */ (Object.keys(originalMethods))) {
            noteService[method] = async () => {
                throw new Error(
                    'Unexpected service operation: ' + method
                );
            };
        }
    });

    afterEach(function () {
        // Restore original service methods
        Object.assign(noteService, originalMethods);
    });

    describe('Authentication checks', function () {

        for (const method of /** @type {(keyof typeof originalMethods)[]} */ (Object.keys(originalMethods))) {

            it('should reject unauthorized access to ' + method, async function () {
                const context = createContext(false);

                await executeController(method, context);

                expect(context.res.statusCode).to.equal(401);

                expect(context.res.body).to.deep.equal({
                    success: false,
                    message: 'Access denied. Please log in first.'
                });

                expect(context.errors).to.be.empty;
            });
        }
    });

    describe('createNote()', function () {

        it('should return 400 for invalid note input', async function () {
            noteService.createNote = async () => ({
                kind: 'invalid',
                message: 'Note title is required.'
            });

            const context = createContext();

            await executeController('createNote', context);

            expect(context.res.statusCode).to.equal(400);

            expect(context.res.body).to.deep.equal({
                success: false,
                message: 'Note title is required.'
            });

            expect(context.logs).to.deep.include({
                level: 'warn',
                event: 'note_creation_failed',
                userId: testUser.id,
                reason: 'invalid_input',
                message: 'Note creation rejected'
            });

            expect(context.errors).to.be.empty;
        });

        it('should return 201 for successful note creation', async function () {
            noteService.createNote = async (userId, body) => {
                expect(userId).to.equal(testUser.id);
                expect(body).to.deep.equal(noteBody);

                return {
                    kind: 'success',
                    note: createdNote
                };
            };

            const context = createContext();

            await executeController('createNote', context);

            expect(context.res.statusCode).to.equal(201);

            expect(context.res.body).to.deep.equal({
                success: true,
                message: 'Note created successfully!',
                note: createdNote
            });

            expect(context.logs).to.deep.include({
                level: 'info',
                event: 'note_created',
                userId: testUser.id,
                noteId: testNote.id,
                message: 'Note created successfully'
            });

            expect(context.errors).to.be.empty;
        });
    });

    describe('getAllNotes()', function () {

        it('should return 200 with user notes and their count', async function () {
            noteService.getAllNotes = async (userId) => {
                expect(userId).to.equal(testUser.id);
                return [testNote];
            };

            const context = createContext();

            await executeController('getAllNotes', context);

            expect(context.res.statusCode).to.equal(200);

            expect(context.res.body).to.deep.equal({
                success: true,
                count: 1,
                notes: [testNote]
            });

            expect(context.logs).to.deep.include({
                level: 'info',
                event: 'notes_retrieved',
                userId: testUser.id,
                noteCount: 1,
                message: 'User notes retrieved successfully'
            });

            expect(context.errors).to.be.empty;
        });
    });

    describe('getSingleNote()', function () {

        it('should return 404 for unavailable notes', async function () {
            noteService.getSingleNote = async () => ({
                kind: 'notFound',
                message: 'Note not found.'
            });

            const context = createContext();

            await executeController('getSingleNote', context);

            expect(context.res.statusCode).to.equal(404);

            expect(context.res.body).to.deep.equal({
                success: false,
                message: 'Note not found.'
            });

            expect(context.logs).to.deep.include({
                level: 'warn',
                event: 'note_retrieval_failed',
                userId: testUser.id,
                reason: 'not_found_or_not_owned',
                message: 'Note retrieval rejected'
            });

            expect(context.errors).to.be.empty;
        });

        it('should return 200 for successful note retrieval', async function () {
            noteService.getSingleNote = async (id, userId) => {
                expect(id).to.equal('10');
                expect(userId).to.equal(testUser.id);

                return {
                    kind: 'success',
                    note: testNote
                };
            };

            const context = createContext();

            await executeController('getSingleNote', context);

            expect(context.res.statusCode).to.equal(200);

            expect(context.res.body).to.deep.equal({
                success: true,
                note: testNote
            });

            expect(context.logs).to.deep.include({
                level: 'info',
                event: 'note_retrieved',
                userId: testUser.id,
                noteId: testNote.id,
                message: 'Note retrieved successfully'
            });

            expect(context.errors).to.be.empty;
        });
    });

    describe('editNote()', function () {

        it('should return 400 for invalid update input', async function () {
            noteService.editNote = async () => ({
                kind: 'invalid',
                message: 'Note title is required.'
            });

            const context = createContext();

            await executeController('editNote', context);

            expect(context.res.statusCode).to.equal(400);

            expect(context.res.body).to.deep.equal({
                success: false,
                message: 'Note title is required.'
            });

            expect(context.logs).to.deep.include({
                level: 'warn',
                event: 'note_update_failed',
                userId: testUser.id,
                reason: 'invalid_input',
                message: 'Note update rejected'
            });

            expect(context.errors).to.be.empty;
        });

        it('should return 404 when a note cannot be updated', async function () {
            noteService.editNote = async () => ({
                kind: 'notFound',
                message: 'Note not found.'
            });

            const context = createContext();

            await executeController('editNote', context);

            expect(context.res.statusCode).to.equal(404);

            expect(context.res.body).to.deep.equal({
                success: false,
                message: 'Note not found.'
            });

            expect(context.logs).to.deep.include({
                level: 'warn',
                event: 'note_update_failed',
                userId: testUser.id,
                reason: 'not_found_or_not_owned',
                message: 'Note update rejected'
            });

            expect(context.errors).to.be.empty;
        });

        it('should return 200 for a successful note update', async function () {
            noteService.editNote = async (id, userId, body) => {
                expect(id).to.equal('10');
                expect(userId).to.equal(testUser.id);
                expect(body).to.deep.equal(noteBody);

                return { kind: 'success' };
            };

            const context = createContext();

            await executeController('editNote', context);

            expect(context.res.statusCode).to.equal(200);

            expect(context.res.body).to.deep.equal({
                success: true,
                message: 'Note updated successfully!'
            });

            expect(context.logs).to.deep.include({
                level: 'info',
                event: 'note_updated',
                userId: testUser.id,
                noteId: 10,
                message: 'Note updated successfully'
            });

            expect(context.errors).to.be.empty;
        });
    });

    describe('removeNote()', function () {

        it('should return 404 when a note cannot be deleted', async function () {
            noteService.removeNote = async () => ({
                kind: 'notFound',
                message: 'Note not found.'
            });

            const context = createContext();

            await executeController('removeNote', context);

            expect(context.res.statusCode).to.equal(404);

            expect(context.res.body).to.deep.equal({
                success: false,
                message: 'Note not found.'
            });

            expect(context.logs).to.deep.include({
                level: 'warn',
                event: 'note_deletion_failed',
                userId: testUser.id,
                reason: 'not_found_or_not_owned',
                message: 'Note deletion rejected'
            });

            expect(context.errors).to.be.empty;
        });

        it('should return 200 for successful note deletion', async function () {
            noteService.removeNote = async (id, userId) => {
                expect(id).to.equal('10');
                expect(userId).to.equal(testUser.id);

                return { kind: 'success' };
            };

            const context = createContext();

            await executeController('removeNote', context);

            expect(context.res.statusCode).to.equal(200);

            expect(context.res.body).to.deep.equal({
                success: true,
                message: 'Note deleted successfully!'
            });

            expect(context.logs).to.deep.include({
                level: 'info',
                event: 'note_deleted',
                userId: testUser.id,
                noteId: 10,
                message: 'Note deleted successfully'
            });

            expect(context.errors).to.be.empty;
        });
    });

    describe('Exception handling', function () {

        for (const method of /** @type {(keyof typeof originalMethods)[]} */ (Object.keys(originalMethods))) {

            it('should forward unexpected exceptions from ' + method, async function () {
                const serviceError = new Error(
                    'Simulated service failure'
                );

                noteService[method] = async () => {
                    throw serviceError;
                };

                const context = createContext();

                await executeController(method, context);

                expect(context.errors).to.have.lengthOf(1);
                expect(context.errors[0]).to.equal(serviceError);

                expect(context.res.statusCode).to.equal(
                    undefined
                );

                expect(context.res.body).to.equal(
                    undefined
                );
            });
        }
    });


    describe('setNotePinned()', function () {
        it('returns 400 for a malformed note ID before calling the service', async function () {
            const context = createContext();
            context.req.params.id = '10suffix';
            await executeController('setNotePinned', context);
            expect(context.res.statusCode).to.equal(400);
            expect(context.res.body).to.deep.equal({ success: false, message: 'Invalid note ID.' });
            expect(context.errors).to.be.empty;
        });

        it('returns 400 for invalid pin input', async function () {
            noteService.setNotePinned = async () => ({ kind: 'invalid', message: 'is_pinned must be a boolean.' });
            const context = createContext();
            await executeController('setNotePinned', context);
            expect(context.res.statusCode).to.equal(400);
            expect(context.res.body).to.deep.equal({ success: false, message: 'is_pinned must be a boolean.' });
            expect(context.errors).to.be.empty;
        });

        it('returns the same 404 for missing and non-owned notes', async function () {
            noteService.setNotePinned = async () => ({ kind: 'notFound', message: 'Note not found.' });
            const context = createContext();
            await executeController('setNotePinned', context);
            expect(context.res.statusCode).to.equal(404);
            expect(context.res.body).to.deep.equal({ success: false, message: 'Note not found.' });
            expect(context.errors).to.be.empty;
        });

        it('passes the validated ID, owner and body and logs success', async function () {
            const context = createContext();
            context.req.body = { is_pinned: true };
            noteService.setNotePinned = async (id, userId, body) => {
                expect([id, userId, body]).to.deep.equal(['10', testUser.id, { is_pinned: true }]);
                return { kind: 'success' };
            };
            await executeController('setNotePinned', context);
            expect(context.res.statusCode).to.equal(200);
            expect(context.res.body).to.deep.equal({ success: true, message: 'Note pin status changed successfully!' });
            expect(context.logs).to.deep.include({
                level: 'info', event: 'note_pin_changed', userId: testUser.id,
                noteId: 10, message: 'Note pin status changed successfully'
            });
            expect(context.errors).to.be.empty;
        });
    });
    describe('setNoteOrganization()', function () {
        it('rejects a malformed ID before calling the service', async function () {
            const context = createContext();
            context.req.params.id = '01';
            await executeController('setNoteOrganization', context);
            expect(context.res.statusCode).to.equal(400);
            expect(context.errors).to.be.empty;
        });

        it('returns 400 for invalid labels and 404 for unavailable notes', async function () {
            noteService.setNoteOrganization = async () => ({ kind: 'invalid', message: 'Invalid labels.' });
            const invalid = createContext();
            await executeController('setNoteOrganization', invalid);
            expect(invalid.res.statusCode).to.equal(400);
            expect(invalid.res.body).to.deep.equal({ success: false, message: 'Invalid labels.' });
            noteService.setNoteOrganization = async () => ({ kind: 'notFound', message: 'Note not found.' });
            const missing = createContext();
            await executeController('setNoteOrganization', missing);
            expect(missing.res.statusCode).to.equal(404);
            expect(missing.res.body).to.deep.equal({ success: false, message: 'Note not found.' });
        });

        it('passes owner, validated ID and labels and logs no private labels', async function () {
            const context = createContext();
            const labels = { category: 'Private category', tags: ['Private tag'] };
            context.req.body = labels;
            noteService.setNoteOrganization = async (id, owner, body) => {
                expect([id, owner, body]).to.deep.equal(['10', testUser.id, labels]);
                return { kind: 'success' };
            };
            await executeController('setNoteOrganization', context);
            expect(context.res.statusCode).to.equal(200);
            expect(context.logs).to.deep.include({ level: 'info', event: 'note_organization_changed',
                userId: testUser.id, noteId: 10, message: 'Note organization changed successfully' });
            expect(JSON.stringify(context.logs)).not.to.include('Private');
            expect(context.errors).to.be.empty;
        });
    });
});
