import { expect } from 'chai';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);

// Test-only fallback when no JWT secret is configured
process.env.JWT_SECRET ||= 'unit-test-secret-not-for-production';

/** @type {typeof import('bcryptjs')} */
const bcrypt = require('bcryptjs');
/** @type {typeof import('jsonwebtoken')} */
const jwt = require('jsonwebtoken');

/** @type {typeof import('../../src/services/authService.js')} */
const authService = require('../../src/services/authService');
/** @type {typeof import('../../src/models/userModel.js')} */
const userModel = require('../../src/models/userModel');
/** @type {typeof import('../../src/config/jwt.js')} */
const jwtConfig = require('../../src/config/jwt');
const { jwtSecret } = jwtConfig;

/**
 * Adapt a checked plain-object fixture to the MySQL row contract.
 * @param {Pick<import('../../src/types/index.js').UserRow, 'id' | 'name' | 'email' | 'password'>} row
 * @returns {import('../../src/types/index.js').UserRow}
 */
function asUserRow(row) {
    return /** @type {import('../../src/types/index.js').UserRow} */ (/** @type {unknown} */ (row));
}

describe('Authentication Service Unit Tests', function () {

    const originalFindUser = userModel.findUserByEmail;
    const originalCreateUser = userModel.createUser;

    const validUser = {
        name: 'Test User',
        email: 'test@example.com',
        password: 'TestPass123!'
    };

    beforeEach(function () {
        // Prevent unexpected real database operations
        userModel.findUserByEmail = async () => {
            throw new Error('Unexpected database lookup');
        };

        userModel.createUser = async () => {
            throw new Error('Unexpected database insertion');
        };
    });

    afterEach(function () {
        // Restore original database functions
        userModel.findUserByEmail = originalFindUser;
        userModel.createUser = originalCreateUser;
    });

    describe('registerUser()', function () {

        it('should reject non-string input', async function () {
            const result = await authService.registerUser({
                ...validUser,
                name: 123
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject an empty name', async function () {
            const result = await authService.registerUser({
                ...validUser,
                name: '   '
            });

            assert.ok(result.kind === 'invalid');
            expect(result.message).to.equal(
                'Name cannot be empty.'
            );
        });

        it('should reject names exceeding 100 characters', async function () {
            const result = await authService.registerUser({
                ...validUser,
                name: 'a'.repeat(101)
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject invalid email addresses', async function () {
            const result = await authService.registerUser({
                ...validUser,
                email: 'invalid-email'
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject emails exceeding 150 characters', async function () {
            const result = await authService.registerUser({
                ...validUser,
                email: 'a'.repeat(151) + '@example.com'
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject passwords shorter than 8 characters', async function () {
            const result = await authService.registerUser({
                ...validUser,
                password: 'short'
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject passwords exceeding 72 bytes', async function () {
            const result = await authService.registerUser({
                ...validUser,
                password: 'a'.repeat(73)
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject oversized multibyte passwords', async function () {
            const result = await authService.registerUser({
                ...validUser,
                password: '\u00e9'.repeat(37)
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject duplicate email addresses', async function () {
            userModel.findUserByEmail = async () => asUserRow({
                id: 1,
                name: validUser.name,
                email: validUser.email,
                password: 'existing-hash'
            });

            const result = await authService.registerUser(
                validUser
            );

            expect(result.kind).to.equal('conflict');
        });

        it('should register a user with a hashed password', async function () {
            /** @type {string[]} */
            const lookupEmails = [];

            userModel.findUserByEmail = async (email) => {
                lookupEmails.push(email);
                return undefined;
            };

            /** @type {string | undefined} */
            let storedPassword;

            userModel.createUser = async (
                name, email, hashedPassword
            ) => {
                storedPassword = hashedPassword;

                return {
                    id: 1,
                    name,
                    email
                };
            };

            const result = await authService.registerUser({
                ...validUser,
                name: '  Test User  ',
                email: '  TeSt@Example.COM  '
            });

            assert.ok(result.kind === 'success');
            expect(lookupEmails).to.deep.equal([validUser.email]);
            expect(result.user.name).to.equal('Test User');
            expect(result.user.email).to.equal('test@example.com');

            expect(result.user).not.to.have.property('password');

            assert.ok(typeof storedPassword === 'string');
            expect(storedPassword).not.to.equal(
                validUser.password
            );

            const passwordMatches = await bcrypt.compare(
                validUser.password,
                storedPassword
            );

            expect(passwordMatches).to.equal(true);
        });

        it('should preserve database exceptions', async function () {
            const databaseError = new Error(
                'Simulated database failure'
            );

            userModel.findUserByEmail = async () => {
                throw databaseError;
            };

            await assert.rejects(
                authService.registerUser(validUser),
                error => error === databaseError
            );
        });
    });

    describe('loginUser()', function () {

        it('should reject non-string credentials', async function () {
            const result = await authService.loginUser({
                email: 123,
                password: validUser.password
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject empty credentials', async function () {
            const result = await authService.loginUser({
                email: '',
                password: ''
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject oversized email addresses', async function () {
            const result = await authService.loginUser({
                email: 'a'.repeat(151) + '@example.com',
                password: validUser.password
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject oversized passwords', async function () {
            const result = await authService.loginUser({
                email: validUser.email,
                password: 'a'.repeat(73)
            });

            expect(result.kind).to.equal('invalid');
        });

        it('should reject unregistered users', async function () {
            userModel.findUserByEmail = async () => undefined;

            const result = await authService.loginUser({
                email: validUser.email,
                password: validUser.password
            });

            expect(result.kind).to.equal('unauthorized');
        });

        it('should reject an incorrect password', async function () {
            const hashedPassword = await bcrypt.hash(
                validUser.password,
                4
            );

            userModel.findUserByEmail = async () => asUserRow({
                id: 1,
                name: validUser.name,
                email: validUser.email,
                password: hashedPassword
            });

            const result = await authService.loginUser({
                email: validUser.email,
                password: 'WrongPassword123!'
            });

            expect(result.kind).to.equal('unauthorized');
        });

        it('should return a valid JWT for correct credentials', async function () {
            const hashedPassword = await bcrypt.hash(
                validUser.password,
                4
            );

            /** @type {string[]} */
            const lookupEmails = [];

            userModel.findUserByEmail = async (email) => {
                lookupEmails.push(email);

                return asUserRow({
                    id: 1,
                    name: validUser.name,
                    email: validUser.email,
                    password: hashedPassword
                });
            };

            const result = await authService.loginUser({
                email: '  TeSt@Example.COM  ',
                password: validUser.password
            });

            assert.ok(result.kind === 'success');
            expect(lookupEmails).to.deep.equal([validUser.email]);
            expect(result.token).to.be.a('string');

            const decoded = jwt.verify(
                result.token,
                jwtSecret,
                { algorithms: ['HS256'] }
            );

            assert.ok(typeof decoded === 'object' && decoded !== null);
            expect(decoded.id).to.equal(1);
            expect(decoded.email).to.equal(validUser.email);

            assert.ok(typeof decoded.iat === 'number');
            assert.ok(typeof decoded.exp === 'number');

            expect(decoded.exp - decoded.iat).to.equal(86400);

            expect(result.user).not.to.have.property('password');
        });

        it('should preserve database exceptions during login', async function () {
            const databaseError = new Error(
                'Simulated login database failure'
            );

            userModel.findUserByEmail = async () => {
                throw databaseError;
            };

            await assert.rejects(
                authService.loginUser({
                    email: validUser.email,
                    password: validUser.password
                }),
                error => error === databaseError
            );
        });
    });
});
