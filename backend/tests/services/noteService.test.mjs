import { expect } from 'chai';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);

/** @type {typeof import('../../src/services/noteService.js')} */
const noteService = require('../../src/services/noteService');
/** @type {typeof import('../../src/models/noteModel.js')} */
const noteModel = require('../../src/models/noteModel');

/**
 * Adapt a checked plain-object fixture to the MySQL row contract.
 * @param {Pick<import('../../src/types/index.js').NoteRow, 'id' | 'user_id' | 'title' | 'content' | 'is_pinned' | 'created_at' | 'updated_at'>} row
 * @returns {import('../../src/types/index.js').NoteRow}
 */
function asNoteRow(row) {
    return /** @type {import('../../src/types/index.js').NoteRow} */ (/** @type {unknown} */ (row));
}

describe('Note Service Unit Tests', function () {

    const originalMethods = {
        createNote: noteModel.createNote,
        getNotesByUser: noteModel.getNotesByUser,
        getNoteById: noteModel.getNoteById,
        updateNote: noteModel.updateNote,
        deleteNote: noteModel.deleteNote,
        setNotePinned: noteModel.setNotePinned
    };

    const userId = 1;
    const noteId = '10';

    const validNote = {
        title: 'Test Note',
        content: '<p>Test content</p>'
    };

    const existingNote = asNoteRow({
        id: 10,
        user_id: userId,
        ...validNote,
        is_pinned: /** @type {const} */ (0),
        created_at: new Date(),
        updated_at: new Date()
    });

    beforeEach(function () {
        // Prevent unexpected real database operations
        for (const method of /** @type {(keyof typeof originalMethods)[]} */ (Object.keys(originalMethods))) {
            noteModel[method] = async () => {
                throw new Error(
                    'Unexpected database operation: ' + method
                );
            };
        }
    });

    afterEach(function () {
        // Restore original database methods
        Object.assign(noteModel, originalMethods);
    });

    describe('createNote()', function () {

        it('should reject non-string titles', async function () {
            const result = await noteService.createNote(userId, {
                title: 123,
                content: 'Test'
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject empty titles', async function () {
            const result = await noteService.createNote(userId, {
                title: '',
                content: 'Test'
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject whitespace-only titles', async function () {
            const result = await noteService.createNote(userId, {
                title: '   ',
                content: 'Test'
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject titles exceeding 255 characters', async function () {
            const result = await noteService.createNote(userId, {
                title: 'a'.repeat(256)
            });

            assert.ok(result.kind === 'invalid');
            expect(result.message).to.equal(
                'Note title must not exceed 255 characters.'
            );
        });

        it('should reject non-string content', async function () {
            const result = await noteService.createNote(userId, {
                title: 'Test',
                content: 123
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject null content in requests', async function () {
            const result = await noteService.createNote(userId, {
                title: 'Test',
                content: null
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should create a note with normalized title', async function () {
            noteModel.createNote = async (id, title, content) => {
                expect(id).to.equal(userId);
                expect(title).to.equal('Test Note');
                expect(content).to.equal(validNote.content);

                return {
                    id: 10,
                    user_id: id,
                    title,
                    content,
                    is_pinned: 0
                };
            };

            const result = await noteService.createNote(userId, {
                title: '  Test Note  ',
                content: validNote.content
            });

            assert.ok(result.kind === 'success');
            expect(result.note.title).to.equal('Test Note');
            expect(result.note.user_id).to.equal(userId);
        });

        it('should default omitted content to an empty string', async function () {
            noteModel.createNote = async (id, title, content) => {
                expect(content).to.equal('');

                return {
                    id: 10,
                    user_id: id,
                    title,
                    content,
                    is_pinned: 0
                };
            };

            const result = await noteService.createNote(userId, {
                title: 'Empty Content Note'
            });

            assert.ok(result.kind === 'success');
            expect(result.note.content).to.equal('');
        });

        it('should accept titles containing 255 characters', async function () {
            const title = 'a'.repeat(255);

            noteModel.createNote = async (id, title, content) => ({
                id: 10,
                user_id: id,
                title,
                content,
                is_pinned: 0
            });

            const result = await noteService.createNote(userId, {
                title
            });

            assert.ok(result.kind === 'success');
            expect(result.note.title).to.equal(title);
        });

        it('should accept 255 supplementary Unicode characters', async function () {
            const title = String.fromCodePoint(0x1F600).repeat(255);

            noteModel.createNote = async (id, title, content) => ({
                id: 10,
                user_id: id,
                title,
                content,
                is_pinned: 0
            });

            const result = await noteService.createNote(userId, {
                title
            });

            assert.ok(result.kind === 'success');
            expect(result.note.title).to.equal(title);
        });

        it('should preserve note creation exceptions', async function () {
            const databaseError = new Error(
                'Simulated note creation failure'
            );

            noteModel.createNote = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteService.createNote(userId, validNote),
                error => error === databaseError
            );
        });
    });

    describe('getAllNotes()', function () {

        it('should retrieve notes belonging to the requested user', async function () {
            noteModel.getNotesByUser = async (id) => {
                expect(id).to.equal(userId);
                return [existingNote];
            };

            const result = await noteService.getAllNotes(userId);

            expect(result).to.have.lengthOf(1);
            expect(result[0]).to.deep.equal(existingNote);
        });

        it('should return an empty array when no notes exist', async function () {
            noteModel.getNotesByUser = async () => [];

            const result = await noteService.getAllNotes(userId);

            expect(result).to.deep.equal([]);
        });

        it('should preserve note listing exceptions', async function () {
            const databaseError = new Error(
                'Simulated listing failure'
            );

            noteModel.getNotesByUser = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteService.getAllNotes(userId),
                error => error === databaseError
            );
        });
    });

    describe('getSingleNote()', function () {

        it('should retrieve a note using its ID and owner ID', async function () {
            noteModel.getNoteById = async (id, ownerId) => {
                expect(id).to.equal(noteId);
                expect(ownerId).to.equal(userId);

                return existingNote;
            };

            const result = await noteService.getSingleNote(
                noteId,
                userId
            );

            assert.ok(result.kind === 'success');
            expect(result.note).to.deep.equal(existingNote);
        });

        it('should return notFound when a note is unavailable', async function () {
            noteModel.getNoteById = async () => undefined;

            const result = await noteService.getSingleNote(
                noteId,
                userId
            );

            assert.ok(result.kind === 'notFound');
            expect(result.message).to.equal('Note not found.');
        });

        it('should preserve nullable database content', async function () {
            noteModel.getNoteById = async () => asNoteRow({
                ...existingNote,
                content: null
            });

            const result = await noteService.getSingleNote(
                noteId,
                userId
            );

            assert.ok(result.kind === 'success');
            expect(result.note.content).to.equal(null);
        });

        it('should preserve single-note retrieval exceptions', async function () {
            const databaseError = new Error(
                'Simulated retrieval failure'
            );

            noteModel.getNoteById = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteService.getSingleNote(noteId, userId),
                error => error === databaseError
            );
        });
    });

    describe('editNote()', function () {

        it('should reject invalid update titles', async function () {
            const result = await noteService.editNote(
                noteId,
                userId,
                { title: '' }
            );

            expect(result.kind).to.equal('invalid');
        });

        it('should reject oversized update titles', async function () {
            const result = await noteService.editNote(
                noteId,
                userId,
                { title: 'a'.repeat(256) }
            );

            expect(result.kind).to.equal('invalid');
        });

        it('should reject invalid update content', async function () {
            const result = await noteService.editNote(
                noteId,
                userId,
                { title: 'Updated', content: 123 }
            );

            expect(result.kind).to.equal('invalid');
        });

        it('should update a note using its ID and owner ID', async function () {
            noteModel.updateNote = async (
                id, ownerId, title, content
            ) => {
                expect(id).to.equal(noteId);
                expect(ownerId).to.equal(userId);
                expect(title).to.equal('Updated Note');
                expect(content).to.equal('<p>Updated</p>');

                return true;
            };

            const result = await noteService.editNote(
                noteId,
                userId,
                {
                    title: '  Updated Note  ',
                    content: '<p>Updated</p>'
                }
            );

            expect(result.kind).to.equal('success');
        });

        it('should return notFound when an update affects no note', async function () {
            noteModel.updateNote = async () => false;

            const result = await noteService.editNote(
                noteId,
                userId,
                validNote
            );

            expect(result.kind).to.equal('notFound');
        });

        it('should preserve note update exceptions', async function () {
            const databaseError = new Error(
                'Simulated update failure'
            );

            noteModel.updateNote = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteService.editNote(noteId, userId, validNote),
                error => error === databaseError
            );
        });
    });

    describe('removeNote()', function () {

        it('should delete a note using its ID and owner ID', async function () {
            noteModel.deleteNote = async (id, ownerId) => {
                expect(id).to.equal(noteId);
                expect(ownerId).to.equal(userId);

                return true;
            };

            const result = await noteService.removeNote(
                noteId,
                userId
            );

            expect(result.kind).to.equal('success');
        });

        it('should return notFound when deletion affects no note', async function () {
            noteModel.deleteNote = async () => false;

            const result = await noteService.removeNote(
                noteId,
                userId
            );

            expect(result.kind).to.equal('notFound');
        });

        it('should preserve note deletion exceptions', async function () {
            const databaseError = new Error(
                'Simulated deletion failure'
            );

            noteModel.deleteNote = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteService.removeNote(noteId, userId),
                error => error === databaseError
            );
        });
    });


    describe('setNotePinned()', function () {
        it('rejects missing and non-boolean pin status before reaching the model', async function () {
            for (const value of [undefined, null, 0, 1, 'true', [], {}]) {
                expect(await noteService.setNotePinned(noteId, userId, { is_pinned: value }))
                    .to.deep.equal({ kind: 'invalid', message: 'is_pinned must be a boolean.' });
            }
        });

        for (const pinned of [true, false]) {
            it(`passes ${pinned} and the owner ID to the model`, async function () {
                noteModel.setNotePinned = async (id, ownerId, value) => {
                    expect([id, ownerId, value]).to.deep.equal([noteId, userId, pinned]);
                    return true;
                };
                expect(await noteService.setNotePinned(noteId, userId, { is_pinned: pinned }))
                    .to.deep.equal({ kind: 'success' });
            });
        }

        it('returns notFound when the owner-scoped update matches no note', async function () {
            noteModel.setNotePinned = async () => false;
            expect(await noteService.setNotePinned(noteId, userId, { is_pinned: true }))
                .to.deep.equal({ kind: 'notFound', message: 'Note not found.' });
        });

        it('preserves model exceptions', async function () {
            const failure = new Error('Simulated pin failure');
            noteModel.setNotePinned = async () => { throw failure; };
            await assert.rejects(noteService.setNotePinned(noteId, userId, { is_pinned: true }), error => error === failure);
        });

        it('wraps non-Error failures', async function () {
            noteModel.setNotePinned = async () => { throw 'Simulated failure'; };
            await assert.rejects(noteService.setNotePinned(noteId, userId, { is_pinned: true }), error => {
                assert.ok(error instanceof Error);
                return error.cause === 'Simulated failure';
            });
        });
    });
});
