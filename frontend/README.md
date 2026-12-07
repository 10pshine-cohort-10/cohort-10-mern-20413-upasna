# Notes App Frontend

A React and TypeScript frontend for managing personal notes.

## Features

- User registration, login and logout
- Protected routes and session management
- Create, view, edit and delete notes
- Rich text editing with Tiptap
- Sanitized note previews
- Responsive dashboard
- Loading and error handling

## Technologies

- React
- TypeScript
- Vite
- Axios
- React Router
- Tiptap
- DOMPurify
- Jest and React Testing Library

## Setup

Install the dependencies:

```bash
npm ci
```

Copy `.env.example` to `.env` if you need to configure
a different backend URL.

The default API URL is:

```
http://localhost:5000/api
```

Make sure the backend server and MySQL database are running.

Start the frontend:

```bash
npm run dev
```

Open the local URL displayed in the terminal.
The default frontend URL is http://localhost:5173.

## Testing

Run the automated tests:

```bash
npm test -- --runInBand
```

Generate a coverage report:

```bash
npm run test:coverage -- --runInBand
```

## Code Quality

Run ESLint:

```bash
npm run lint
```

Check TypeScript and create a production build:

```bash
npm run build
```

ESLint checks TypeScript and React source and test files.
Generated coverage files, build output and dependencies
are excluded.

## Project Structure

- `src/components` - Reusable UI components
- `src/context` - Authentication state
- `src/hooks` - Custom React hooks
- `src/pages` - Application pages
- `src/services` - Backend API integration
- `src/styles` - Application styling
- `src/types` - TypeScript interfaces
- `src/utils` - Content sanitization utilities
- `tests` - Automated frontend tests

Private environment files, dependencies, coverage reports
and build output should not be committed to Git.
