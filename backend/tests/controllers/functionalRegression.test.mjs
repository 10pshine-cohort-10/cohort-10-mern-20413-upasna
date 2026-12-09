import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
process.env.JWT_SECRET ||= 'functional-regression-test-secret-only';

/** @type {typeof import('../../src/controllers/noteController.js')} */
const noteController = require('../../src/controllers/noteController');
/** @type {typeof import('../../src/services/noteService.js')} */
const noteService = require('../../src/services/noteService');
/** @type {typeof import('../../src/services/authService.js')} */
const authService = require('../../src/services/authService');
/** @type {typeof import('../../src/models/userModel.js')} */
const userModel = require('../../src/models/userModel');

/** @param {string} id */
function createContext(id) {
    let statusCode = 0;
    /** @type {unknown} */
    let responseBody;
    /** @type {Record<string, unknown>[]} */
    const logs = [];

    const req = /** @type {import('express').Request<import('../../src/types/index.js').NoteParams, {}, import('../../src/types/index.js').NoteBody>} */ (
        /** @type {unknown} */ ({
            user: { id: 1, email: 'test@example.com' },
            params: { id },
            body: { title: 'Updated note', content: 'Content' },
            log: {
                warn() {},
                /** @param {Record<string, unknown>} entry */
                info(entry) { logs.push(entry); }
            }
        })
    );

    const res = /** @type {import('express').Response} */ (
        /** @type {unknown} */ ({
            /** @param {number} code */
            status(code) { statusCode = code; return this; },
            /** @param {unknown} body */
            json(body) { responseBody = body; return this; }
        })
    );

    /** @type {import('express').NextFunction} */
    const next = (error) => { throw error; };

    return {
        req, res, next, logs,
        get statusCode() { return statusCode; },
        get responseBody() { return responseBody; }
    };
}

describe('Note ID regression checks', function () {
    const invalidIds = [
        '10suffix', '01', '0', '-1', '1.5', '1e1',
        ' 10', '10\n', '9007199254740992', '0xA', ''
    ];

    for (const method of /** @type {const} */ (['getSingleNote', 'editNote', 'removeNote'])) {
        it(`rejects malformed IDs before ${method} reaches the service`, async function () {
            const original = noteService[method];
            let calls = 0;
            noteService[method] = async () => {
                calls++;
                throw new Error('Invalid ID reached the service');
            };

            try {
                for (const id of invalidIds) {
                    const context = createContext(id);
                    await noteController[method](context.req, context.res, context.next);
                    assert.equal(context.statusCode, 400, `ID: ${JSON.stringify(id)}`);
                    assert.deepEqual(context.responseBody, {
                        success: false, message: 'Invalid note ID.'
                    });
                }
                assert.equal(calls, 0);
            } finally {
                // Restore the precise method signature.
                Object.assign(noteService, { [method]: original });
            }
        });
    }

    for (const method of /** @type {const} */ (['editNote', 'removeNote'])) {
        it(`uses the validated ID for ${method} and its activity log`, async function () {
            const original = noteService[method];
            let calls = 0;
            /** @type {typeof noteService.removeNote} */
            const replacement = async (id, userId) => {
                calls++;
                assert.equal(id, '10');
                assert.equal(userId, 1);
                return { kind: 'success' };
            };
            noteService[method] = replacement;

            try {
                const context = createContext('10');
                await noteController[method](context.req, context.res, context.next);
                assert.equal(context.statusCode, 200);
                assert.equal(calls, 1);
                assert.equal(context.logs[0]?.noteId, 10);
            } finally {
                Object.assign(noteService, { [method]: original });
            }
        });
    }
});

describe('Concurrent registration regression checks', function () {
    const body = {
        name: 'Test User', email: 'test@example.com', password: 'TestPass123!'
    };

    const duplicate = Object.assign(new Error('Duplicate entry'), {
        code: 'ER_DUP_ENTRY', errno: 1062
    });

    for (const failure of [duplicate, new Error('Failed to create user.', { cause: duplicate })]) {
        it(`returns conflict for ${failure.message}`, async function () {
            const originalFind = userModel.findUserByEmail;
            const originalCreate = userModel.createUser;
            userModel.findUserByEmail = async () => undefined;
            userModel.createUser = async () => { throw failure; };

            try {
                const result = await authService.registerUser(body);
                assert.deepEqual(result, {
                    kind: 'conflict', message: 'An account with this email already exists.'
                });
            } finally {
                userModel.findUserByEmail = originalFind;
                userModel.createUser = originalCreate;
            }
        });
    }

    it('preserves unrelated database errors', async function () {
        const originalFind = userModel.findUserByEmail;
        const originalCreate = userModel.createUser;
        const failure = new Error('Failed to create user.', {
            cause: Object.assign(new Error('Connection lost'), { code: 'ECONNRESET' })
        });
        userModel.findUserByEmail = async () => undefined;
        userModel.createUser = async () => { throw failure; };

        try {
            await assert.rejects(authService.registerUser(body), (error) => error === failure);
        } finally {
            userModel.findUserByEmail = originalFind;
            userModel.createUser = originalCreate;
        }
    });
});
