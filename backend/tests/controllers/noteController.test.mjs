
import { expect } from 'chai';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const noteController = require(
    '../../src/controllers/noteController'
);

const noteService = require(
    '../../src/services/noteService'
);

const testUser = {
    id: 1,
    email: 'test@example.com'
};

const testNote = {
    id: 10,
    user_id: 1,
    title: 'Test Note',
    content: '<p>Test content</p>'
};

const noteBody = {
    title: 'Test Note',
    content: '<p>Test content</p>'
};

// Create mock Express request and response objects
function createContext(authenticated = true) {
    const logs = [];
    const errors = [];

    const req = {
        user: authenticated ? testUser : undefined,
        params: { id: '10' },
        body: { ...noteBody },

        log: {
            info(data, message) {
                logs.push({
                    level: 'info',
                    ...data,
                    message
                });
            },

            warn(data, message) {
                logs.push({
                    level: 'warn',
                    ...data,
                    message
                });
            }
        }
    };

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

    const next = (error) => {
        errors.push(error);
    };

    return { req, res, next, logs, errors };
}

// Execute a controller with the mock context
async function executeController(method, context) {
    await noteController[method](
        context.req,
        context.res,
        context.next
    );
}

describe('Note Controller Unit Tests', function () {

    const originalMethods = {
        createNote: noteService.createNote,
        getAllNotes: noteService.getAllNotes,
        getSingleNote: noteService.getSingleNote,
        editNote: noteService.editNote,
        removeNote: noteService.removeNote
    };

    beforeEach(function () {
        // Prevent unexpected real service operations
        for (const method of Object.keys(originalMethods)) {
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

        for (const method of Object.keys(originalMethods)) {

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
                    note: testNote
                };
            };

            const context = createContext();

            await executeController('createNote', context);

            expect(context.res.statusCode).to.equal(201);

            expect(context.res.body).to.deep.equal({
                success: true,
                message: 'Note created successfully!',
                note: testNote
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

        for (const method of Object.keys(originalMethods)) {

            it('should forward unexpected exceptions from ' + method, async function () {
                const serviceError = new Error(
                    'Simulated service failure'
                );

                noteService[method] = async () => {
                    throw serviceError;
                };

                const context = createContext();

                await executeController(method, context);

                expect(context.errors).to.deep.equal([
                    serviceError
                ]);

                expect(context.res.statusCode).to.equal(
                    undefined
                );

                expect(context.res.body).to.equal(
                    undefined
                );
            });
        }
    });
});
