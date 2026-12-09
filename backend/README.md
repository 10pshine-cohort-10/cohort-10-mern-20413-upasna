# Notes App - Backend

10Pearls SHINE Internship | Cohort 10

Developed by Upasna Kumari

## Overview

A RESTful backend for a secure personal notes application.
It provides authenticated account management, private notes,
persistent organization features and structured logging.

## Technology Stack

- Node.js and Express.js
- MySQL-compatible relational database
- JWT authentication and bcryptjs password hashing
- Pino and pino-http logging
- JSDoc and strict TypeScript checking
- Mocha, Chai and Supertest
- SonarQube and CodeRabbit

## Architecture

    Client
      |
    Express Routes
      |
    Authentication Middleware
      |
    Controllers
      |
    Services
      |
    Models
      |
    MySQL Database

Controllers handle HTTP requests and responses.
Services implement validation and business logic.
Models provide parameterized database access.
Middleware protects authenticated routes.

## Features

- User registration and login
- JWT-based authentication
- Owner-scoped notes CRUD
- Persistent note pinning
- Categories and tags
- Profile viewing and editing
- Secure password changes
- Input validation and global exception handling
- Structured HTTP and user activity logging

## Project Structure

    backend/
      database/       Database schema and migrations
      src/
        config/       Database and authentication configuration
        controllers/  HTTP request handlers
        middleware/   Authentication middleware
        models/       Database access
        routes/       REST API routes
        services/     Business logic
        server.js     Application entry point
      tests/          Unit and integration tests

## Getting Started

### Prerequisites

- Node.js 24 and npm
- MySQL or compatible MariaDB server
- Git

### Database Setup

Execute database/schema.sql using a MySQL client.

The default database name is notes_app_db.

For existing installations, follow the migration instructions
in [Database Documentation](database/README.md).

### Environment Configuration

From the backend directory, create a local .env file from
.env.example if one does not already exist.

    Copy-Item .env.example .env

Configure the following variables:

| Variable | Purpose |
|---|---|
| PORT | Backend port, normally 5000 |
| DB_HOST | Database hostname |
| DB_PORT | Database port, normally 3306 |
| DB_USER | Database username |
| DB_PASSWORD | Database password |
| DB_NAME | Database name |
| JWT_SECRET | Secure JWT signing secret |
| LOG_LEVEL | Logging verbosity |
| FRONTEND_ORIGIN | Allowed frontend origin |

Generate a secure JWT secret:

    node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

Never commit credentials, JWT secrets or local .env files.

### Installation and Startup

    npm ci
    npm start

Development mode:

    npm run dev

Health check:

    http://localhost:5000/api/health

## REST API

Base URL: http://localhost:5000/api

Protected endpoints require:

    Authorization: Bearer <token>

| Method | Endpoint | Purpose | Authentication |
|---|---|---|---|
| GET | /health | Health check | No |
| POST | /auth/register | Register account | No |
| POST | /auth/login | Sign in | No |
| GET | /auth/profile | Retrieve profile | Yes |
| PATCH | /auth/profile | Update name and email | Yes |
| PATCH | /auth/profile/password | Change password | Yes |
| GET | /notes | List personal notes | Yes |
| POST | /notes | Create note | Yes |
| GET | /notes/:id | Retrieve note | Yes |
| PUT | /notes/:id | Update note | Yes |
| DELETE | /notes/:id | Delete note | Yes |
| PATCH | /notes/:id/pin | Update pin status | Yes |
| PATCH | /notes/:id/organization | Update category and tags | Yes |

### Example Request Bodies

Registration:

    {
      "name": "Demo User",
      "email": "demo@example.com",
      "password": "<strong-password>"
    }

Create note:

    {
      "title": "Project Planning",
      "content": "Complete project documentation.",
      "category": "Internship",
      "tags": ["MERN", "Important"]
    }

Pin note:

    {
      "is_pinned": true
    }

Update organization:

    {
      "category": "University",
      "tags": ["Study"]
    }

Update profile:

    {
      "name": "Updated User",
      "email": "demo@example.com",
      "currentPassword": "<current-password>"
    }

Change password:

    {
      "currentPassword": "<current-password>",
      "newPassword": "<new-password>"
    }

## Database Design

The database contains two primary tables:

- users: account information and password hashes.
- notes: private notes, ownership, content, pin status,
  category, serialized tags and timestamps.

Each user can own multiple notes. Foreign key constraints
maintain referential integrity.

See [Database Documentation](database/README.md).

## Security Practices

- Passwords are hashed using bcrypt.
- JWTs are validated before protected operations.
- SQL queries use parameterized values.
- Note access is restricted to the authenticated owner.
- Account changes require current-password verification.
- Duplicate email addresses are rejected.
- Application errors and logs are sanitized.
- CORS restricts permitted browser origins.

Previously issued JWTs remain valid until expiration.
Password changes do not revoke tokens on other devices.

## Automated Testing

    npm run typecheck
    npm run typecheck:tests
    npm run test:unit

For database integration tests, ensure the database is running
and the configured test account can create and remove the
temporary integration database.

PowerShell:

    $env:RUN_DB_INTEGRATION = "1"
    npm run test:integration
    Remove-Item Env:RUN_DB_INTEGRATION

The integration suite uses an isolated temporary database.

Verified results:

- 163 unit tests passed.
- 23 API integration tests passed.
- Strict source and test type checking passed.
- Temporary integration database cleanup verified.
- Dependency audit reported zero vulnerabilities.

Run the dependency audit:

    npm audit

See [Test Documentation](tests/README.md).

## Code Quality

Combined application verification on December 10, 2026:

- SonarQube Quality Gate: Passed
- New code coverage: 90.4%
- New code duplication: 0.0%
- New issues: 0
- Security hotspots: 0

SonarQube Community Build provides limited security analysis.
These results do not constitute a comprehensive security audit.

## Related Pull Requests

- Backend: PR #1
- Frontend: PR #2

Both implementations are maintained on separate feature branches
for mentor review.
