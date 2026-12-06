
# Notes App - Backend Testing Documentation

## 1. Overview

The backend uses Mocha, Chai, and Supertest for automated
unit and integration testing.

The tests verify business logic, HTTP responses, database
operations, authentication, authorization, and exception
handling.

## 2. Testing Tools

| Tool | Purpose |
|---|---|
| Mocha | Test execution framework |
| Chai | Assertion library |
| Supertest | HTTP API testing |

## 3. Test Coverage Areas

| Test Suite | Number of Tests |
|---|---:|
| Authentication Service | 19 |
| Note Service | 27 |
| User Model | 7 |
| Note Model | 18 |
| Authentication Controller | 8 |
| Note Controller | 20 |
| Authentication Middleware | 16 |
| API Integration | 8 |
| Total | 123 |

These numbers represent the number of automated tests,
not a code coverage percentage.

## 4. Running Unit Tests

Install the project dependencies:

    npm ci

Run the unit tests:

    npm run test:unit

Expected result:

    115 passing

Unit tests use mocked dependencies to test individual
components without modifying actual database records.

## 5. Running Integration Tests

Prerequisites:

- Running local MySQL or compatible MariaDB server.
- Correct database credentials in the local .env file.
- Permission to create and delete temporary databases.

Run the following PowerShell commands:

    $env:RUN_DB_INTEGRATION = "1"

    try {
        npm run test:integration
    }
    finally {
        Remove-Item Env:RUN_DB_INTEGRATION -ErrorAction SilentlyContinue
    }

Expected result:

    8 passing

Integration tests create a randomly named temporary
database using the application's SQL schema.

The temporary database is removed during test cleanup.

Existing application database records are not used
by the integration tests.

## 6. Running the Default Test Suite

    npm test

Expected result:

    115 passing
    8 pending

The eight pending integration tests are intentionally
disabled unless explicitly enabled.

Integration tests should run in a separate process
to ensure database configuration isolation.

## 7. Type Checking

Run strict TypeScript checking:

    npm run typecheck

The backend uses JavaScript with JSDoc type annotations
and strict TypeScript checking.

## 8. Testing Strategy

### Controller Tests

Verify HTTP status codes, response messages,
activity logging, and exception forwarding.

### Service Tests

Verify business logic, input validation, password
hashing, JWT generation, and ownership parameters.

### Model Tests

Verify parameterized SQL queries, database operations,
ownership conditions, and exception handling.

### Middleware Tests

Verify JWT signatures, expiration, supported
algorithms, user claims, and unauthorized access.

### Integration Tests

Verify complete authentication and note CRUD workflows,
database persistence, password hashing, input validation,
and cross-user access prevention.

## 9. Test Results

At the completion of the initial backend testing
milestone:

- Unit tests: 115 passed.
- Integration tests: 8 passed.
- Total automated tests: 123 passed.
- Strict TypeScript errors: 0.
