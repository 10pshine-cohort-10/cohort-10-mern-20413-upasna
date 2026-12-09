# Notes App - Frontend

10Pearls SHINE Internship | Cohort 10

Developed by Upasna Kumari

## Overview

A responsive personal notes application built with React
and TypeScript. It provides an organized workspace for
creating, managing and securely accessing personal notes.

The interface uses a coordinated pastel color palette with
accessible text colors and subtle visual interactions.

## Technology Stack

- React and TypeScript
- Vite
- React Router
- Axios
- Tiptap rich text editor
- DOMPurify
- Lucide React icons
- Jest and React Testing Library
- ESLint
- SonarQube and CodeRabbit

## Features

### Authentication and Account Management

- User registration and login
- Protected application routes
- JWT session management
- Logout functionality
- Profile viewing and editing
- Secure password changes

### Notes Management

- Create, view, update and delete personal notes
- Rich text editing
- Live search by title and content
- Note sorting
- Persistent pinning
- Categories and tags
- Category and tag filtering
- Reset filters

### Backup and Restore

- Export individual notes as plain text
- Export all notes as a versioned JSON backup
- Import previously exported notes
- Preserve rich text, categories, tags and pin status
- Backup validation and progress feedback

### User Experience

- Responsive pastel dashboard
- Professional icons and visual feedback
- Loading, empty and error states
- Input validation
- Confirmation and status messages

## Architecture

    React Pages and Components
                |
       Authentication Context
                |
           API Services
                |
          Axios Client
                |
          Express REST API
                |
          MySQL Database

The frontend communicates with the backend through REST APIs.
It does not access the database directly.

## Project Structure

    frontend/
      src/
        components/  Reusable UI components
        context/     Authentication and session management
        pages/       Application pages
        services/    API communication
        styles/      Application styling
        utils/       Validation and content utilities
        types/       Shared TypeScript definitions
      tests/         Automated tests

## Running the Complete Application

Until both pull requests are merged, the frontend and backend
are available on separate feature branches.

To create a separate local workspace containing both branches:

    git clone https://github.com/Upasna091/cohort-10-mern-20413-upasna.git notes-app-local
    cd notes-app-local
    git switch -c local/complete-app origin/feature/backend/setup
    git merge --no-edit origin/feature/frontend/setup

Repository access is required. This integration branch is
for local development and testing only.

### Prerequisites

- Node.js 24 and npm
- Git
- Running backend and configured MySQL database

Follow backend/README.md in the combined workspace
to configure and start the backend.

### Frontend Setup

From the frontend directory:

    npm ci

The default backend API URL is:

    http://localhost:5000/api

For a different API server, configure VITE_API_URL in
a local .env file.

Example:

    VITE_API_URL=http://localhost:5000/api

### Start Development Server

    npm run dev -- --port 5173 --strictPort

Open:

    http://localhost:5173

Keep the backend running in a separate terminal.

### Application Routes

| Route | Purpose |
|---|---|
| /login | User login |
| /register | Account registration |
| /dashboard | Notes workspace |
| /profile | Account management |

## Using the Application

1. Register an account and sign in.
2. Create a note using the rich text editor.
3. Organize notes with categories, tags and pinning.
4. Search or sort notes using the dashboard controls.
5. Access My Profile to manage account details.
6. Export notes for backup or import a previously saved file.

## Backup Format

The application supports version 1 JSON backups with a maximum
of 500 notes and 10 MB per file.

Imports create new notes rather than overwrite existing notes.
Restored notes receive new IDs and timestamps.

Imports are not atomic. An interrupted import may create a
partial set of notes, and the application reports partial progress.

Exported files contain private note content. Keep them secure.

## Automated Testing

Run all tests:

    npm test -- --runInBand

Generate coverage:

    npm run test:coverage -- --runInBand

Run linting:

    npm run lint

Verified results:

- 14 Jest test suites passed.
- 144 automated tests passed.
- TypeScript compilation passed.
- ESLint passed.
- Production build passed.

## Production Build

    npm run build

Preview the production build:

    npm run preview

Code splitting separates React and rich text editor dependencies.

Largest individual JavaScript chunk:

- Before optimization: 804.14 kB
- After optimization: 404.15 kB
- Reduction: approximately 49.74%

All generated JavaScript chunks are below 500 kB.
This is a per-chunk improvement, not a reduction in total
JavaScript transferred or a measured page-loading improvement.

## Security Practices

- Protected routes and authenticated API requests
- Session-based browser token storage
- Rich text sanitization using DOMPurify
- Validation of imported backup files
- Protection against stale authentication requests
- Current-password confirmation for account changes

Dependency verification:

    npm audit
    npm audit --omit=dev

Both audits reported zero vulnerabilities during final verification.

## Combined Code Quality Results

Verified on December 10, 2026:

| Metric | Result |
|---|---|
| Backend unit tests | 163 passed |
| Backend integration tests | 23 passed |
| Frontend tests | 144 passed |
| Total automated tests | 330 passed |
| SonarQube Quality Gate | Passed |
| New code coverage | 90.4% |
| New code duplication | 0.0% |
| New issues | 0 |
| Security hotspots | 0 |
| Reported dependency vulnerabilities | 0 |

These are verified development results, not a guarantee that
the application is free from every possible defect.

## Known Limitations

- Real-time synchronization between active devices is not implemented.
- JWTs already issued on other devices remain valid until expiration.
- Backup imports may partially complete if interrupted.
- SonarQube Community Build has limited security analysis.
- Some manual profile and backup scenarios were deferred;
  automated verification covers these features.

## Related Pull Requests

- Backend implementation: PR #1
- Frontend implementation: PR #2

Final mentor review and submission follow the internship
pull request workflow.
