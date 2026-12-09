# Notes App - Database Documentation

## 1. Overview

The Notes App uses MySQL-compatible relational database
storage to manage user accounts and private notes.

- Database name: notes_app_db
- Storage engine: InnoDB
- Character set: utf8mb4
- Collation: utf8mb4_general_ci

## 2. Database Setup

### Prerequisites

- MySQL or compatible MariaDB server
- Node.js and npm
- Access to a database user with appropriate permissions

### Step 1: Create the Database

Open MySQL Workbench, phpMyAdmin, or another compatible
SQL client.

Open and execute the following SQL file:

    database/schema.sql

The script creates the database and its required tables
if they do not already exist.

### Step 2: Configure Environment Variables

From the backend directory, create a .env file using
the provided .env.example file.

PowerShell:

    Copy-Item .env.example .env

Only run this command if a .env file does not already exist.

Configure the following variables:

| Variable | Description |
|---|---|
| PORT | Backend server port |
| LOG_LEVEL | Pino logging level |
| DB_HOST | Database server hostname |
| DB_USER | Database username |
| DB_PASSWORD | Database password |
| DB_NAME | Database name |
| DB_PORT | Database server port |
| JWT_SECRET | Secure JWT signing secret |

Generate a strong random JWT secret using:

    node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

Store the generated value securely in the local .env file.

Never commit actual credentials or JWT secrets.

### Step 3: Install Dependencies

    npm ci

### Step 4: Start the Backend

    npm start

### Step 5: Verify Server Availability

Open:

    http://localhost:5000/api/health

The server should return a successful health response.

The health endpoint confirms server availability.
A successful registration or login request also verifies
database connectivity.

## 3. Database Tables

### Users Table

Stores registered user accounts.

| Column | Data Type | Constraints |
|---|---|---|
| id | INT | Primary key, auto increment |
| name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(150) | NOT NULL, UNIQUE |
| password | VARCHAR(255) | NOT NULL |
| created_at | TIMESTAMP | Automatic creation time |
| updated_at | TIMESTAMP | Automatic update time |

Passwords are hashed using bcrypt before storage.

### Notes Table

Stores private notes associated with registered users.

| Column | Data Type | Constraints |
|---|---|---|
| id | INT | Primary key, auto increment |
| user_id | INT | Foreign key, NOT NULL |
| title | VARCHAR(255) | NOT NULL |
| content | LONGTEXT | Nullable |
| is_pinned | TINYINT UNSIGNED | NOT NULL, default 0 (unpinned), 1 (pinned) |
| category | VARCHAR(60) | Nullable, optional note category |
| tags_json | TEXT | Nullable, serialized JSON array of tags |
| created_at | TIMESTAMP | Automatic creation time |
| updated_at | TIMESTAMP | Automatic update time |

LONGTEXT supports storing formatted note content.

## 4. Database Relationship

The users and notes tables have a one-to-many relationship.

    users (1) -------- (Many) notes
      id  <---------------- user_id

- One user can have multiple notes.
- Each note belongs to exactly one user.
- The notes.user_id column references users.id.
- ON DELETE CASCADE removes associated notes when a
  user account is deleted.

## 5. Security Measures

- Password hashing using bcrypt.
- Unique email constraint.
- Parameterized SQL queries to prevent SQL injection.
- JWT-based authentication.
- User-specific authorization for note operations.
- Database credentials stored in environment variables.
- Sensitive information excluded from activity logs.
- Sanitized database exception logging.
- Foreign key constraints for referential integrity.

## 6. Backend Architecture

Database operations follow a layered architecture:

    Routes
      |
    Controllers
      |
    Services
      |
    Models
      |
    MySQL Database

Controllers handle HTTP requests and responses.
Services handle business logic and validation.
Models execute database queries.

The database connection pool is configured in:

    src/config/database.js

User-related queries are implemented in:

    src/models/userModel.js

Note-related queries are implemented in:

    src/models/noteModel.js

## 7. Database Schema Maintenance

The schema.sql file supports initial database creation.

It does not automatically migrate existing tables when
their definitions change.

Future schema changes should be documented and applied
using appropriate database migrations.

Existing application data should be backed up before
performing database structure changes.

### Migration: note pinning

For an existing local database, stop the backend and back up the database
before running this command from the backend directory:

    node database/migrate-note-pinning.js --apply

The script uses the configured local DB_NAME and adds the is_pinned column
only if it is missing. It does not drop or recreate tables. Existing notes
default to unpinned. New installations already have the column in schema.sql.
Run migrations one at a time; the database user needs ALTER permission.

Pin status is persisted through PATCH /api/notes/:id/pin with JSON
`{"is_pinned": true}` or `{"is_pinned": false}`. The route requires JWT
authentication and verifies note ownership. Note responses expose the stored
numeric flag (0 or 1). Pinning leaves the content and updated_at unchanged;
the frontend groups pinned notes separately from normal sorting.

### Migration: note categories and tags

For existing installations, stop the application and back up the database.
Apply the pinning migration first if needed, then run from `backend`:

    node database/migrate-note-organization.js --apply

The migration adds only missing nullable fields: `category` (VARCHAR(60))
and `tags_json` (TEXT containing a JSON array). It can be run again safely.
Legacy notes have no category and expose an empty tags array. Existing users,
notes, pin flags, and content timestamps are unchanged.

Organization is per note rather than a separate category/tag catalog. The
client derives available labels from the authenticated user's own notes.
POST /api/notes accepts optional `category` and `tags`; omitted values default
to `null` and `[]`. PATCH /api/notes/:id/organization replaces both fields
and requires both values, e.g. `{"category":"University","tags":["FYP","Research"]}`.
Clear them with `{"category":null,"tags":[]}`. GET and POST responses expose
`category` and `tags` (not the internal `tags_json`). Normal PUT edits and pin
operations preserve these fields; organization changes leave `updated_at`
unchanged. Labels are trimmed, NFC-normalized, and limited to 60 characters
per category and 40 per tag, with a maximum of 10 input tags. Duplicate tags
are removed case-insensitively while preserving first spelling. Category
navigation can group case-insensitively on the client. All writes require
JWT authentication and an owned note. No new dependencies are required.

## Account profile API

All three routes require a valid Bearer token. The account is selected from the authenticated user ID, never a client-supplied user ID.

- `GET /api/auth/profile`: ID, name, email and creation timestamp.
- `PATCH /api/auth/profile`: accepts `name`, `email` and `currentPassword`.
- `PATCH /api/auth/profile/password`: accepts `currentPassword` and `newPassword`.

The existing users table is sufficient; no schema migration is needed. Passwords are hashed with bcrypt. Current-password verification is required for both mutations; the conditional update prevents a stale verified password from authorizing a write after a concurrent password change. Duplicate email returns 409; an incorrect current password returns 403. Existing JWTs remain valid until their normal expiration (up to 24 hours); changing a password does not revoke already issued tokens.

### Upgrading an existing remote database

The supplied migration commands intentionally accept local databases
only. For a remote installation, an authorized database administrator
must apply the equivalent schema changes before deploying the backend.

1. Stop the application and other database writers.
2. Back up the target database and verify the recovery procedure.
3. Connect securely using an authorized database administration account.
4. Confirm the selected database and inspect the current notes schema:

       SELECT DATABASE();
       SHOW COLUMNS FROM notes;

5. If is_pinned is missing, apply the pinning prerequisite:

       ALTER TABLE notes ADD COLUMN is_pinned TINYINT UNSIGNED NOT NULL DEFAULT 0;

6. Apply only the following statements whose columns are missing:

       ALTER TABLE notes ADD COLUMN category VARCHAR(60) DEFAULT NULL;
       ALTER TABLE notes ADD COLUMN tags_json TEXT NULL;

7. Verify all column definitions against database/schema.sql.
   Stop and investigate if an existing column has an incompatible definition.
8. Confirm existing note counts and data remain intact, then deploy
   the updated backend and verify authenticated note operations.

Do not run the ALTER statements blindly or concurrently. Existing
columns must not be added again. MySQL DDL may implicitly commit;
use a verified backup rather than assuming transactional rollback.
The local-only migration guard must remain enabled.
