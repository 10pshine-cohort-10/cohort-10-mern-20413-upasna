import { expect } from 'chai';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);

/** @type {import('../helpers/testDoubles.js').DatabaseDouble<Pick<import('../../src/types/index.js').StoredNoteRow, 'id' | 'user_id' | 'title' | 'content' | 'is_pinned' | 'category' | 'tags_json' | 'created_at' | 'updated_at'>>} */
const db = require('../../src/config/database');
/** @type {typeof import('../../src/models/noteModel.js')} */
const noteModel = require('../../src/models/noteModel');

describe('Note Model Unit Tests', function () {

    const originalExecute = db.execute;

    const userId = 1;
    const noteId = '10';

    const testNote = {
        id: 10,
        user_id: userId,
        title: 'Test Note',
        content: '<p>Test content</p>',
        is_pinned: /** @type {const} */ (0),
        category: null,
        tags_json: null,
        created_at: new Date(),
        updated_at: new Date()
    };

    const { tags_json, ...publicFields } = testNote;
    const publicNote = { ...publicFields, tags: [] };
    const organization = { category: null, tags: [] };

    beforeEach(function () {
        // Prevent unexpected real database operations
        db.execute = async () => {
            throw new Error('Unexpected database query');
        };
    });

    afterEach(function () {
        // Restore the actual database method
        db.execute = originalExecute;
    });

    describe('createNote()', function () {

        it('should insert a note using parameterized SQL', async function () {
            db.execute = async (sql, parameters) => {
                expect(sql).to.match(/INSERT INTO\s+notes/i);

                expect(sql).to.match(
                    /VALUES\s*\(\s*\?\s*,\s*\?\s*,\s*\?\s*,\s*\?\s*,\s*\?\s*\)/i
                );

                expect(parameters).to.deep.equal([
                    userId,
                    testNote.title,
                    testNote.content,
                    null,
                    "[]"
                ]);

                return [{
                    insertId: 10,
                    affectedRows: 1
                }, []];
            };

            const result = await noteModel.createNote(
                userId,
                testNote.title,
                testNote.content, organization
            );

            expect(result).to.deep.equal({
                id: 10,
                user_id: userId,
                title: testNote.title,
                content: testNote.content,
                is_pinned: 0,
                category: null,
                tags: []
            });
        });

        it('should preserve formatted note content', async function () {
            const content = '<p><strong>Formatted text</strong></p>';

            db.execute = async (sql, parameters) => {
                expect(parameters[2]).to.equal(content);

                return [{ insertId: 10 }, []];
            };

            const result = await noteModel.createNote(
                userId,
                testNote.title,
                content, organization
            );

            expect(result.content).to.equal(content);
        });

        it('should wrap creation exceptions and preserve their cause', async function () {
            const databaseError = new Error(
                'Simulated insertion failure'
            );

            db.execute = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteModel.createNote(
                    userId,
                    testNote.title,
                    testNote.content, organization
                ),
                error => {
                    assert.ok(error instanceof Error);
                    expect(error.message).to.equal(
                        'Failed to create note.'
                    );

                    expect(error.cause).to.equal(databaseError);

                    return true;
                }
            );
        });
    });

    describe('getNotesByUser()', function () {

        it('should retrieve only notes belonging to the requested user', async function () {
            db.execute = async (sql, parameters) => {
                expect(sql).to.match(/SELECT/i);
                expect(sql).to.match(/FROM\s+notes/i);

                expect(sql).to.match(
                    /WHERE\s+user_id\s*=\s*\?/i
                );

                expect(parameters).to.deep.equal([userId]);

                return [[testNote], []];
            };

            const result = await noteModel.getNotesByUser(userId);

            expect(result).to.deep.equal([publicNote]);
        });

        it('should request notes in descending modification order', async function () {
            db.execute = async (sql) => {
                expect(sql).to.match(
                    /ORDER BY\s+updated_at\s+DESC/i
                );

                return [[testNote], []];
            };

            await noteModel.getNotesByUser(userId);
        });

        it('should return an empty array when no notes exist', async function () {
            db.execute = async () => [[], []];

            const result = await noteModel.getNotesByUser(userId);

            expect(result).to.deep.equal([]);
        });

        it('should wrap listing exceptions and preserve their cause', async function () {
            const databaseError = new Error(
                'Simulated listing failure'
            );

            db.execute = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteModel.getNotesByUser(userId),
                error => {
                    assert.ok(error instanceof Error);
                    expect(error.message).to.equal(
                        'Failed to retrieve user notes.'
                    );

                    expect(error.cause).to.equal(databaseError);

                    return true;
                }
            );
        });
    });

    describe('getNoteById()', function () {

        it('should retrieve a note using both note ID and owner ID', async function () {
            db.execute = async (sql, parameters) => {
                expect(sql).to.match(/FROM\s+notes/i);

                expect(sql).to.match(
                    /WHERE\s+id\s*=\s*\?\s+AND\s+user_id\s*=\s*\?/i
                );

                expect(parameters).to.deep.equal([
                    noteId,
                    userId
                ]);

                return [[testNote], []];
            };

            const result = await noteModel.getNoteById(
                noteId,
                userId
            );

            expect(result).to.deep.equal(publicNote);
        });

        it('should return undefined when a note is missing or not owned', async function () {
            db.execute = async () => [[], []];

            const result = await noteModel.getNoteById(
                noteId,
                2
            );

            expect(result).to.equal(undefined);
        });

        it('should preserve nullable content returned by the database', async function () {
            const nullableNote = {
                ...testNote,
                content: null
            };

            db.execute = async () => [[nullableNote], []];

            const result = await noteModel.getNoteById(
                noteId,
                userId
            );

            assert.ok(result);
            expect(result.content).to.equal(null);
        });

        it('should parameterize suspicious note ID values', async function () {
            const suspiciousId = "10 OR 1=1";

            db.execute = async (sql, parameters) => {
                expect(sql).not.to.include(suspiciousId);

                expect(parameters).to.deep.equal([
                    suspiciousId,
                    userId
                ]);

                return [[], []];
            };

            await noteModel.getNoteById(
                suspiciousId,
                userId
            );
        });

        it('should wrap retrieval exceptions and preserve their cause', async function () {
            const databaseError = new Error(
                'Simulated retrieval failure'
            );

            db.execute = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteModel.getNoteById(noteId, userId),
                error => {
                    assert.ok(error instanceof Error);
                    expect(error.message).to.equal(
                        'Failed to retrieve note.'
                    );

                    expect(error.cause).to.equal(databaseError);

                    return true;
                }
            );
        });
    });

    describe('updateNote()', function () {

        it('should update a note using parameterized values and ownership conditions', async function () {
            db.execute = async (sql, parameters) => {
                expect(sql).to.match(/UPDATE\s+notes/i);

                expect(sql).to.match(
                    /SET\s+title\s*=\s*\?\s*,\s*content\s*=\s*\?/i
                );

                expect(sql).to.match(
                    /WHERE\s+id\s*=\s*\?\s+AND\s+user_id\s*=\s*\?/i
                );

                expect(parameters).to.deep.equal([
                    'Updated Note',
                    '<p>Updated</p>',
                    noteId,
                    userId
                ]);

                return [{ affectedRows: 1 }, []];
            };

            const result = await noteModel.updateNote(
                noteId,
                userId,
                'Updated Note',
                '<p>Updated</p>'
            );

            expect(result).to.equal(true);
        });

        it('should return false when no note is updated', async function () {
            db.execute = async () => [{
                affectedRows: 0
            }, []];

            const result = await noteModel.updateNote(
                noteId,
                userId,
                'Updated Note',
                'Updated content'
            );

            expect(result).to.equal(false);
        });

        it('should wrap update exceptions and preserve their cause', async function () {
            const databaseError = new Error(
                'Simulated update failure'
            );

            db.execute = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteModel.updateNote(
                    noteId,
                    userId,
                    testNote.title,
                    testNote.content
                ),
                error => {
                    assert.ok(error instanceof Error);
                    expect(error.message).to.equal(
                        'Failed to update note.'
                    );

                    expect(error.cause).to.equal(databaseError);

                    return true;
                }
            );
        });
    });

    describe('deleteNote()', function () {

        it('should delete a note using both note ID and owner ID', async function () {
            db.execute = async (sql, parameters) => {
                expect(sql).to.match(/DELETE FROM\s+notes/i);

                expect(sql).to.match(
                    /WHERE\s+id\s*=\s*\?\s+AND\s+user_id\s*=\s*\?/i
                );

                expect(parameters).to.deep.equal([
                    noteId,
                    userId
                ]);

                return [{ affectedRows: 1 }, []];
            };

            const result = await noteModel.deleteNote(
                noteId,
                userId
            );

            expect(result).to.equal(true);
        });

        it('should return false when no note is deleted', async function () {
            db.execute = async () => [{
                affectedRows: 0
            }, []];

            const result = await noteModel.deleteNote(
                noteId,
                userId
            );

            expect(result).to.equal(false);
        });

        it('should wrap deletion exceptions and preserve their cause', async function () {
            const databaseError = new Error(
                'Simulated deletion failure'
            );

            db.execute = async () => {
                throw databaseError;
            };

            await assert.rejects(
                noteModel.deleteNote(noteId, userId),
                error => {
                    assert.ok(error instanceof Error);
                    expect(error.message).to.equal(
                        'Failed to delete note.'
                    );

                    expect(error.cause).to.equal(databaseError);

                    return true;
                }
            );
        });
    });


    describe('setNotePinned()', function () {
        for (const pinned of [true, false]) {
            it(`sets pin status to ${pinned} for the owner only`, async function () {
                db.execute = async (sql, parameters) => {
                    expect(sql).to.match(/SET\s+is_pinned\s*=\s*\?/i);
                    expect(sql).to.include('updated_at = updated_at');
                    expect(sql).to.match(/WHERE\s+id\s*=\s*\?\s+AND\s+user_id\s*=\s*\?/i);
                    expect(parameters).to.deep.equal([pinned ? 1 : 0, noteId, userId]);
                    return [{ affectedRows: 1 }, []];
                };
                expect(await noteModel.setNotePinned(noteId, userId, pinned)).to.equal(true);
            });
        }

        it('returns false for unavailable notes', async function () {
            db.execute = async () => [{ affectedRows: 0 }, []];
            expect(await noteModel.setNotePinned(noteId, userId, true)).to.equal(false);
        });

        it('preserves the database error as the cause', async function () {
            const failure = new Error('Simulated pin failure');
            db.execute = async () => { throw failure; };
            await assert.rejects(noteModel.setNotePinned(noteId, userId, true), error => {
                assert.ok(error instanceof Error);
                return error.message === 'Failed to change note pin status.' && error.cause === failure;
            });
        });
    });
    describe('organization fields', function () {
        it('writes category and tags with parameterized SQL and owner conditions', async function () {
            const labels = { category: "University's work", tags: ['FYP', 'Research'] };
            db.execute = async (sql, parameters) => {
                expect(sql).to.match(/SET\s+category\s*=\s*\?\s*,\s*tags_json\s*=\s*\?/i);
                expect(sql).to.match(/WHERE\s+id\s*=\s*\?\s+AND\s+user_id\s*=\s*\?/i);
                expect(sql).to.include('updated_at = updated_at');
                expect(parameters).to.deep.equal([labels.category, JSON.stringify(labels.tags), noteId, userId]);
                return [{ affectedRows: 1 }, []];
            };
            expect(await noteModel.setNoteOrganization(noteId, userId, labels)).to.equal(true);
        });

        it('returns false when no owned note matches', async function () {
            db.execute = async () => [{ affectedRows: 0 }, []];
            expect(await noteModel.setNoteOrganization(noteId, userId, organization)).to.equal(false);
        });

        it('decodes stored tags and excludes the raw JSON field', async function () {
            db.execute = async () => [[{ ...testNote, category: 'University', tags_json: '["FYP","Research"]' }], []];
            expect(await noteModel.getNoteById(noteId, userId)).to.deep.equal({
                ...publicNote, category: 'University', tags: ['FYP', 'Research']
            });
        });

        it('rejects corrupted stored tags instead of returning invalid API data', async function () {
            db.execute = async () => [[{ ...testNote, tags_json: '[42]' }], []];
            await assert.rejects(noteModel.getNoteById(noteId, userId), /Failed to retrieve note/);
        });

        it('preserves the database exception when organizing fails', async function () {
            const failure = new Error('Simulated write failure');
            db.execute = async () => { throw failure; };
            await assert.rejects(noteModel.setNoteOrganization(noteId, userId, organization), error => {
                assert.ok(error instanceof Error);
                expect(error.cause).to.equal(failure);
                return true;
            });
        });
    });
});
