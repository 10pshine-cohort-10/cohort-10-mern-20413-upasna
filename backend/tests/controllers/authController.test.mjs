import { expect } from 'chai';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

process.env.JWT_SECRET ||= 'unit-test-secret-not-for-production';

/** @type {typeof import('../../src/controllers/authController.js')} */
const authController = require('../../src/controllers/authController');

/** @type {typeof import('../../src/services/authService.js')} */
const authService = require('../../src/services/authService');

// Create mock Express request, response and next function
/** @param {import('../../src/types/index.js').RegisterBody & import('../../src/types/index.js').LoginBody} body */
function createContext(body) {
    /** @type {Record<string, unknown>[]} */
    const logs = [];
    /** @type {unknown[]} */
    const errors = [];

    const req = {
        body,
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

describe('Authentication Controller Unit Tests', function () {

    const originalRegister = authService.registerUser;
    const originalLogin = authService.loginUser;

    const publicUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com'
    };

    const registrationBody = {
        name: publicUser.name,
        email: publicUser.email,
        password: 'TestPass123!'
    };

    const loginBody = {
        email: publicUser.email,
        password: 'TestPass123!'
    };

    beforeEach(function () {
        // Prevent unexpected service operations
        authService.registerUser = async () => {
            throw new Error('Unexpected registration operation');
        };

        authService.loginUser = async () => {
            throw new Error('Unexpected login operation');
        };
    });

    afterEach(function () {
        // Restore original service functions
        authService.registerUser = originalRegister;
        authService.loginUser = originalLogin;
    });

    describe('registerUser()', function () {

        it('should return 400 for invalid registration input', async function () {
            authService.registerUser = async () => ({
                kind: 'invalid',
                message: 'Invalid registration input.'
            });

            const context = createContext({
                name: 123
            });

            await authController.registerUser(
                /** @type {import('express').Request<{}, {}, import('../../src/types/index.js').RegisterBody & import('../../src/types/index.js').LoginBody>} */ (/** @type {unknown} */ (context.req)),
                /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
                context.next
            );

            expect(context.res.statusCode).to.equal(400);

            expect(context.res.body).to.deep.equal({
                success: false,
                message: 'Invalid registration input.'
            });

            expect(context.logs).to.deep.include({
                level: 'warn',
                event: 'registration_failed',
                reason: 'invalid_input',
                message: 'Registration rejected'
            });

            expect(context.errors).to.be.empty;
        });

        it('should return 409 for duplicate email addresses', async function () {
            authService.registerUser = async () => ({
                kind: 'conflict',
                message: 'An account with this email already exists.'
            });

            const context = createContext(registrationBody);

            await authController.registerUser(
                /** @type {import('express').Request<{}, {}, import('../../src/types/index.js').RegisterBody & import('../../src/types/index.js').LoginBody>} */ (/** @type {unknown} */ (context.req)),
                /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
                context.next
            );

            expect(context.res.statusCode).to.equal(409);
            expect(context.res.body?.success).to.equal(false);

            expect(context.res.body?.message).to.equal(
                'An account with this email already exists.'
            );

            expect(context.logs).to.deep.include({
                level: 'warn',
                event: 'registration_failed',
                reason: 'duplicate_email',
                message: 'Registration rejected'
            });

            expect(context.errors).to.be.empty;
        });

        it('should return 201 for successful registration', async function () {
            authService.registerUser = async (body) => {
                expect(body).to.deep.equal(registrationBody);

                return {
                    kind: 'success',
                    user: publicUser
                };
            };

            const context = createContext(registrationBody);

            await authController.registerUser(
                /** @type {import('express').Request<{}, {}, import('../../src/types/index.js').RegisterBody & import('../../src/types/index.js').LoginBody>} */ (/** @type {unknown} */ (context.req)),
                /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
                context.next
            );

            expect(context.res.statusCode).to.equal(201);

            expect(context.res.body).to.deep.equal({
                success: true,
                message: 'Account registered successfully!',
                user: publicUser
            });

            expect(context.res.body?.user)
                .not.to.have.property('password');

            expect(context.logs).to.deep.include({
                level: 'info',
                event: 'user_registered',
                userId: publicUser.id,
                message: 'User registered successfully'
            });

            expect(context.errors).to.be.empty;
        });

        it('should forward unexpected registration exceptions', async function () {
            const serviceError = new Error(
                'Simulated registration failure'
            );

            authService.registerUser = async () => {
                throw serviceError;
            };

            const context = createContext(registrationBody);

            await authController.registerUser(
                /** @type {import('express').Request<{}, {}, import('../../src/types/index.js').RegisterBody & import('../../src/types/index.js').LoginBody>} */ (/** @type {unknown} */ (context.req)),
                /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
                context.next
            );

            expect(context.errors).to.have.lengthOf(1);
            expect(context.errors[0]).to.equal(serviceError);

            expect(context.res.statusCode).to.equal(undefined);
            expect(context.res.body).to.equal(undefined);
        });
    });

    describe('loginUser()', function () {

        it('should return 400 for invalid login input', async function () {
            authService.loginUser = async () => ({
                kind: 'invalid',
                message: 'Invalid login input.'
            });

            const context = createContext({
                email: 123
            });

            await authController.loginUser(
                /** @type {import('express').Request<{}, {}, import('../../src/types/index.js').RegisterBody & import('../../src/types/index.js').LoginBody>} */ (/** @type {unknown} */ (context.req)),
                /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
                context.next
            );

            expect(context.res.statusCode).to.equal(400);

            expect(context.res.body).to.deep.equal({
                success: false,
                message: 'Invalid login input.'
            });

            expect(context.logs).to.deep.include({
                level: 'warn',
                event: 'login_failed',
                reason: 'invalid_input',
                message: 'Login rejected'
            });

            expect(context.errors).to.be.empty;
        });

        it('should return 401 for incorrect credentials', async function () {
            authService.loginUser = async () => ({
                kind: 'unauthorized',
                message: 'Invalid email or password.'
            });

            const context = createContext(loginBody);

            await authController.loginUser(
                /** @type {import('express').Request<{}, {}, import('../../src/types/index.js').RegisterBody & import('../../src/types/index.js').LoginBody>} */ (/** @type {unknown} */ (context.req)),
                /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
                context.next
            );

            expect(context.res.statusCode).to.equal(401);

            expect(context.res.body).to.deep.equal({
                success: false,
                message: 'Invalid email or password.'
            });

            expect(context.logs).to.deep.include({
                level: 'warn',
                event: 'login_failed',
                reason: 'invalid_credentials',
                message: 'Login rejected'
            });

            expect(context.errors).to.be.empty;
        });

        it('should return 200 and a token for successful login', async function () {
            const testToken = 'mock-jwt-token';

            authService.loginUser = async (body) => {
                expect(body).to.deep.equal(loginBody);

                return {
                    kind: 'success',
                    token: testToken,
                    user: publicUser
                };
            };

            const context = createContext(loginBody);

            await authController.loginUser(
                /** @type {import('express').Request<{}, {}, import('../../src/types/index.js').RegisterBody & import('../../src/types/index.js').LoginBody>} */ (/** @type {unknown} */ (context.req)),
                /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
                context.next
            );

            expect(context.res.statusCode).to.equal(200);

            expect(context.res.body).to.deep.equal({
                success: true,
                message: 'Login successful!',
                token: testToken,
                user: publicUser
            });

            expect(context.logs).to.deep.include({
                level: 'info',
                event: 'user_logged_in',
                userId: publicUser.id,
                message: 'User logged in successfully'
            });

            expect(context.errors).to.be.empty;
        });

        it('should forward unexpected login exceptions', async function () {
            const serviceError = new Error(
                'Simulated login failure'
            );

            authService.loginUser = async () => {
                throw serviceError;
            };

            const context = createContext(loginBody);

            await authController.loginUser(
                /** @type {import('express').Request<{}, {}, import('../../src/types/index.js').RegisterBody & import('../../src/types/index.js').LoginBody>} */ (/** @type {unknown} */ (context.req)),
                /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
                context.next
            );

            expect(context.errors).to.have.lengthOf(1);
            expect(context.errors[0]).to.equal(serviceError);

            expect(context.res.statusCode).to.equal(undefined);
            expect(context.res.body).to.equal(undefined);
        });
    });
});
