
import {
    describe,
    expect,
    test,
    jest,
    beforeEach
} from '@jest/globals';

import {
    render,
    screen
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import App from '../src/App';

import {
    getAllNotes
} from '../src/services/noteService';

// Mock authentication API requests
jest.mock('../src/services/authService', () => ({
    loginUser: jest.fn(),
    registerUser: jest.fn()
}));

// Mock notes API requests
jest.mock('../src/services/noteService', () => ({
    getAllNotes: jest.fn(),
    createNote: jest.fn(),
    updateNote: jest.fn(),
    deleteNote: jest.fn()
}));

// Mock Vite environment configuration
jest.mock('../src/services/apiConfig', () => ({
    API_BASE_URL: 'http://localhost:5000/api'
}));

// Isolate routing from rich text editor functionality
jest.mock('../src/components/RichTextEditor', () => ({
    RichTextEditor: () => null
}));

const mockedGetNotes = jest.mocked(getAllNotes);

const testSession = {
    token: 'mock-test-token',
    user: {
        id: 1,
        name: 'Test User',
        email: 'test@example.com'
    }
};

function renderApp(path: string) {
    window.history.replaceState(null, '', path);

    return render(<App />);
}

function saveTestSession(): void {
    sessionStorage.setItem(
        'notes_app_session',
        JSON.stringify(testSession)
    );
}

beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');

    mockedGetNotes.mockReset();

    mockedGetNotes.mockResolvedValue({
        success: true,
        count: 0,
        notes: []
    });
});

describe('Application routing', () => {
    test('protects the profile page when logged out', async () => {
        renderApp('/profile');
        expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
        expect(window.location.pathname).toBe('/login');
    });

    test('redirects home page to login when logged out', async () => {

        renderApp('/');

        expect(
            await screen.findByRole('heading', {
                name: 'Welcome back'
            })
        ).toBeInTheDocument();

        expect(window.location.pathname).toBe('/login');
    });

    test('redirects unknown routes to login', async () => {

        renderApp('/unknown-page');

        expect(
            await screen.findByRole('heading', {
                name: 'Welcome back'
            })
        ).toBeInTheDocument();

        expect(window.location.pathname).toBe('/login');
    });

    test('protects dashboard from unauthenticated users', async () => {

        renderApp('/dashboard');

        expect(
            await screen.findByRole('heading', {
                name: 'Welcome back'
            })
        ).toBeInTheDocument();

        expect(window.location.pathname).toBe('/login');
    });

    test('navigates from login to registration', async () => {

        const user = userEvent.setup();

        renderApp('/login');

        await user.click(
            screen.getByRole('link', {
                name: 'Create an account'
            })
        );

        expect(
            await screen.findByRole('heading', {
                name: 'Create your account'
            })
        ).toBeInTheDocument();

        expect(window.location.pathname).toBe('/register');
    });

    test('redirects authenticated home page to dashboard', async () => {

        saveTestSession();

        renderApp('/');

        expect(
            await screen.findByRole('heading', {
                name: 'No notes yet'
            })
        ).toBeInTheDocument();

        expect(window.location.pathname)
            .toBe('/dashboard');
    });

    test('redirects authenticated users away from login', async () => {

        saveTestSession();

        renderApp('/login');

        expect(
            await screen.findByRole('heading', {
                name: 'No notes yet'
            })
        ).toBeInTheDocument();

        expect(window.location.pathname)
            .toBe('/dashboard');
    });

    test('redirects authenticated unknown routes to dashboard', async () => {

        saveTestSession();

        renderApp('/unknown-page');

        expect(
            await screen.findByRole('heading', {
                name: 'No notes yet'
            })
        ).toBeInTheDocument();

        expect(window.location.pathname)
            .toBe('/dashboard');
    });

});
