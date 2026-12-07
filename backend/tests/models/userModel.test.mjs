import { expect } from 'chai';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);

/** @type {import('../helpers/testDoubles.js').DatabaseDouble<Pick<import('../../src/types/index.js').UserRow, 'id' | 'name' | 'email' | 'password'>>} */
const db = require('../../src/config/database');
/** @type {typeof import('../../src/models/userModel.js')} */
const userModel = require('../../src/models/userModel');

describe('User Model Unit Tests', function () {

    const originalExecute = db.execute;

    const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        password: 'test-password-hash'
    };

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

    describe('findUserByEmail()', function () {

        it('should retrieve a user by email', async function () {
            db.execute = async (sql, parameters) => {
                expect(sql).to.match(/SELECT/i);
                expect(sql).to.match(/FROM\s+users/i);
                expect(sql).to.match(/WHERE\s+email\s*=\s*\?/i);

                expect(parameters).to.deep.equal([
                    testUser.email
                ]);

                return [[testUser], []];
            };

            const result = await userModel.findUserByEmail(
                testUser.email
            );

            expect(result).to.deep.equal(testUser);
        });

        it('should return undefined when no user exists', async function () {
            db.execute = async () => [[], []];

            const result = await userModel.findUserByEmail(
                'missing@example.com'
            );

            expect(result).to.equal(undefined);
        });

        it('should pass email as a parameter instead of embedding it in SQL', async function () {
            const suspiciousEmail = "test' OR '1'='1";

            db.execute = async (sql, parameters) => {
                expect(sql).not.to.include(suspiciousEmail);
                expect(sql).to.match(/WHERE\s+email\s*=\s*\?/i);

                expect(parameters).to.deep.equal([
                    suspiciousEmail
                ]);

                return [[], []];
            };

            await userModel.findUserByEmail(
                suspiciousEmail
            );
        });

        it('should wrap lookup exceptions and preserve their cause', async function () {
            const databaseError = new Error(
                'Simulated database lookup failure'
            );

            db.execute = async () => {
                throw databaseError;
            };

            await assert.rejects(
                userModel.findUserByEmail(testUser.email),
                error => {
                    assert.ok(error instanceof Error);
                    expect(error.message).to.equal(
                        'Failed to find user by email.'
                    );

                    expect(error.cause).to.equal(
                        databaseError
                    );

                    return true;
                }
            );
        });
    });

    describe('createUser()', function () {

        it('should insert a user using parameterized SQL', async function () {
            db.execute = async (sql, parameters) => {
                expect(sql).to.match(/INSERT INTO\s+users/i);

                expect(sql).to.match(
                    /VALUES\s*\(\s*\?\s*,\s*\?\s*,\s*\?\s*\)/i
                );

                expect(parameters).to.deep.equal([
                    testUser.name,
                    testUser.email,
                    testUser.password
                ]);

                return [{
                    insertId: 1,
                    affectedRows: 1
                }, []];
            };

            const result = await userModel.createUser(
                testUser.name,
                testUser.email,
                testUser.password
            );

            expect(result.id).to.equal(1);
            expect(result.name).to.equal(testUser.name);
            expect(result.email).to.equal(testUser.email);
        });

        it('should not expose the password in returned user information', async function () {
            db.execute = async () => [{
                insertId: 1,
                affectedRows: 1
            }, []];

            const result = await userModel.createUser(
                testUser.name,
                testUser.email,
                testUser.password
            );

            expect(result).to.deep.equal({
                id: 1,
                name: testUser.name,
                email: testUser.email
            });

            expect(result).not.to.have.property('password');
        });

        it('should wrap insertion exceptions and preserve their cause', async function () {
            const databaseError = new Error(
                'Simulated database insertion failure'
            );

            db.execute = async () => {
                throw databaseError;
            };

            await assert.rejects(
                userModel.createUser(
                    testUser.name,
                    testUser.email,
                    testUser.password
                ),
                error => {
                    assert.ok(error instanceof Error);
                    expect(error.message).to.equal(
                        'Failed to create user.'
                    );

                    expect(error.cause).to.equal(
                        databaseError
                    );

                    return true;
                }
            );
        });
    });
});
