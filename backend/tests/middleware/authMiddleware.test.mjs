import { expect } from 'chai';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

process.env.JWT_SECRET ||= 'unit-test-secret-not-for-production';

/** @type {typeof import('jsonwebtoken')} */
const jwt = require('jsonwebtoken');

/** @type {typeof import('../../src/middleware/authMiddleware.js')} */
const authMiddleware = require('../../src/middleware/authMiddleware');

/** @type {typeof import('../../src/config/jwt.js')} */
const jwtConfig = require('../../src/config/jwt');
const { jwtSecret } = jwtConfig;

// Create mock Express request and response objects
/** @param {string} [authorization] */
function createContext(authorization) {
    let nextCalled = 0;

    /** @type {{headers: {authorization?: string}, user?: import('../../src/types/index.js').AuthenticatedUser}} */
    const req = {
        headers: {},
        user: undefined
    };

    if (authorization !== undefined) {
        req.headers.authorization = authorization;
    }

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

    const next = () => {
        nextCalled++;
    };

    return {
        req,
        res,
        next,
        getNextCount: () => nextCalled
    };
}

// Generate a test JWT
/**
 * @param {Record<string, unknown>} payload
 * @param {import('jsonwebtoken').SignOptions} [options]
 */
function generateToken(payload, options = {}) {
    return jwt.sign(payload, jwtSecret, {
        algorithm: 'HS256',
        ...options
    });
}

// Verify that unauthorized requests are rejected
/** @param {ReturnType<typeof createContext>} context */
function expectUnauthorized(context) {
    expect(context.res.statusCode).to.equal(401);
    expect(context.res.body?.success).to.equal(false);
    expect(context.getNextCount()).to.equal(0);
    expect(context.req.user).to.equal(undefined);
}

describe('Authentication Middleware Unit Tests', function () {

    const validUser = {
        id: 1,
        email: 'test@example.com'
    };

    it('should reject requests without an authorization header', function () {
        const context = createContext();

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject unsupported authorization schemes', function () {
        const context = createContext(
            'Basic example-credentials'
        );

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject an empty bearer token', function () {
        const context = createContext('Bearer ');

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject malformed JWT tokens', function () {
        const context = createContext(
            'Bearer invalid-token'
        );

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject tokens signed with an incorrect secret', function () {
        const token = jwt.sign(
            validUser,
            jwtSecret + '-incorrect-test-secret',
            { algorithm: 'HS256' }
        );

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject expired tokens', function () {
        const token = generateToken(validUser, {
            expiresIn: -10
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject unsupported JWT algorithms', function () {
        const token = jwt.sign(
            validUser,
            jwtSecret,
            { algorithm: 'HS384' }
        );

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject tokens containing string user IDs', function () {
        const token = generateToken({
            id: '1',
            email: validUser.email
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject tokens containing zero user IDs', function () {
        const token = generateToken({
            id: 0,
            email: validUser.email
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject tokens containing negative user IDs', function () {
        const token = generateToken({
            id: -1,
            email: validUser.email
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject tokens containing non-integer user IDs', function () {
        const token = generateToken({
            id: 1.5,
            email: validUser.email
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject tokens without an email claim', function () {
        const token = generateToken({
            id: 1
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject tokens containing blank email claims', function () {
        const token = generateToken({
            id: 1,
            email: '   '
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should reject tokens containing non-string email claims', function () {
        const token = generateToken({
            id: 1,
            email: 123
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expectUnauthorized(context);
    });

    it('should authenticate valid tokens and call next exactly once', function () {
        const token = generateToken(validUser, {
            expiresIn: '5m'
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expect(context.req.user).to.deep.equal(validUser);

        expect(context.getNextCount()).to.equal(1);

        expect(context.res.statusCode).to.equal(undefined);

        expect(context.res.body).to.equal(undefined);
    });

    it('should attach only expected user information to the request', function () {
        const token = generateToken({
            ...validUser,
            extraClaim: 'unnecessary-information'
        });

        const context = createContext('Bearer ' + token);

        authMiddleware(
            /** @type {import('express').Request} */ (/** @type {unknown} */ (context.req)),
            /** @type {import('express').Response} */ (/** @type {unknown} */ (context.res)),
            context.next
        );

        expect(context.req.user).to.deep.equal({
            id: validUser.id,
            email: validUser.email
        });

        expect(context.req.user)
            .not.to.have.property('extraClaim');

        expect(context.getNextCount()).to.equal(1);
    });
});
