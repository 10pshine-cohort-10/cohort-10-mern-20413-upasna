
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

import {
    MemoryRouter,
    Routes,
    Route
} from 'react-router-dom';

import { AuthProvider } from '../src/context/AuthProvider';
import { useAuth } from '../src/hooks/useAuth';

import { LoginPage } from '../src/pages/LoginPage';
import { RegisterPage } from '../src/pages/RegisterPage';

import {
    ProtectedRoute
} from '../src/components/ProtectedRoute';

import {
    PublicRoute
} from '../src/components/PublicRoute';

import {
    loginUser,
    registerUser
} from '../src/services/authService';

// Mock backend authentication requests
jest.mock('../src/services/authService', () => ({
    loginUser: jest.fn(),
    registerUser: jest.fn()
}));

// Mock API error handling
jest.mock('../src/services/api', () => ({
    getApiErrorMessage: (error: unknown) =>
        error instanceof Error
            ? error.message
            : 'Something went wrong.'
}));

const mockedLogin = jest.mocked(loginUser);
const mockedRegister = jest.mocked(registerUser);

const testUser = {
    id: 1,
    name: 'Test User',
    email: 'test@example.com'
};

const testSession = {
    user: testUser,
    token: 'mock-test-token'
};

// Temporary dashboard for authentication testing
function TestDashboard() {
    const { user, logout } = useAuth();

    return (
        <div>
            <h1>Test Dashboard</h1>

            <p>{user?.name}</p>

            <button type="button" onClick={logout}>
                Logout
            </button>
        </div>
    );
}

// Render application with authentication and routing
function renderAuthApp(path = '/login') {
    return render(
        <AuthProvider>
            <MemoryRouter initialEntries={[path]}>
                <Routes>

                    <Route element={<PublicRoute />}>
                        <Route
                            path="/login"
                            element={<LoginPage />}
                        />

                        <Route
                            path="/register"
                            element={<RegisterPage />}
                        />
                    </Route>

                    <Route element={<ProtectedRoute />}>
                        <Route
                            path="/dashboard"
                            element={<TestDashboard />}
                        />
                    </Route>

                </Routes>
            </MemoryRouter>
        </AuthProvider>
    );
}

beforeEach(() => {
    sessionStorage.clear();
    mockedLogin.mockReset();
    mockedRegister.mockReset();
});

describe('Login functionality', () => {

    test('displays the login form', () => {
        renderAuthApp();

        expect(
            screen.getByRole('heading', {
                name: 'Welcome back'
            })
        ).toBeInTheDocument();

        expect(
            screen.getByLabelText('Email address')
        ).toBeInTheDocument();

        expect(
            screen.getByLabelText('Password', {
                exact: true
            })
        ).toBeInTheDocument();
    });

    test('toggles password visibility', async () => {
        const user = userEvent.setup();

        renderAuthApp();

        const password =
            screen.getByLabelText('Password', {
                exact: true
            });

        expect(password).toHaveAttribute(
            'type',
            'password'
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Show password'
            })
        );

        expect(password).toHaveAttribute('type', 'text');
    });

    test('logs in and redirects to dashboard', async () => {
        const user = userEvent.setup();

        mockedLogin.mockResolvedValue({
            success: true,
            message: 'Login successful!',
            ...testSession
        });

        renderAuthApp();

        await user.type(
            screen.getByLabelText('Email address'),
            testUser.email
        );

        await user.type(
            screen.getByLabelText('Password', {
                exact: true
            }),
            'TestPass123!'
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Sign in'
            })
        );

        expect(
            await screen.findByRole('heading', {
                name: 'Test Dashboard'
            })
        ).toBeInTheDocument();

        expect(mockedLogin).toHaveBeenCalledWith({
            email: testUser.email,
            password: 'TestPass123!'
        });

        expect(
            JSON.parse(
                sessionStorage.getItem(
                    'notes_app_session'
                ) ?? '{}'
            )
        ).toEqual(testSession);
    });

    test('displays invalid login error', async () => {
        const user = userEvent.setup();

        mockedLogin.mockRejectedValue(
            new Error('Invalid email or password.')
        );

        renderAuthApp();

        await user.type(
            screen.getByLabelText('Email address'),
            testUser.email
        );

        await user.type(
            screen.getByLabelText('Password', {
                exact: true
            }),
            'WrongPassword'
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Sign in'
            })
        );

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Invalid email or password.'
        );
    });

});

describe('Registration functionality', () => {

    test('displays the registration form', () => {
        renderAuthApp('/register');

        expect(
            screen.getByLabelText('Full name')
        ).toBeInTheDocument();

        expect(
            screen.getByLabelText('Email address')
        ).toBeInTheDocument();

        expect(
            screen.getByLabelText('Confirm password')
        ).toBeInTheDocument();
    });

    test('registers a new user successfully', async () => {
        const user = userEvent.setup();

        mockedRegister.mockResolvedValue({
            success: true,
            message: 'Account registered successfully!',
            user: testUser
        });

        renderAuthApp('/register');

        await user.type(
            screen.getByLabelText('Full name'),
            testUser.name
        );

        await user.type(
            screen.getByLabelText('Email address'),
            testUser.email
        );

        await user.type(
            screen.getByLabelText('Password', {
                exact: true
            }),
            'TestPass123!'
        );

        await user.type(
            screen.getByLabelText('Confirm password'),
            'TestPass123!'
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Create account'
            })
        );

        expect(
            await screen.findByRole('heading', {
                name: 'Account created!'
            })
        ).toBeInTheDocument();

        expect(mockedRegister).toHaveBeenCalledWith({
            name: testUser.name,
            email: testUser.email,
            password: 'TestPass123!'
        });
    });

    test('rejects mismatched passwords', async () => {
        const user = userEvent.setup();

        renderAuthApp('/register');

        await user.type(
            screen.getByLabelText('Full name'),
            testUser.name
        );

        await user.type(
            screen.getByLabelText('Email address'),
            testUser.email
        );

        await user.type(
            screen.getByLabelText('Password', {
                exact: true
            }),
            'TestPass123!'
        );

        await user.type(
            screen.getByLabelText('Confirm password'),
            'DifferentPass123!'
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Create account'
            })
        );

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent('Passwords do not match.');

        expect(mockedRegister).not.toHaveBeenCalled();
    });

});

describe('Session management and protected routes', () => {

    test('redirects unauthenticated users to login', async () => {
        renderAuthApp('/dashboard');

        expect(
            await screen.findByRole('heading', {
                name: 'Welcome back'
            })
        ).toBeInTheDocument();
    });

    test('restores an existing session', () => {
        sessionStorage.setItem(
            'notes_app_session',
            JSON.stringify(testSession)
        );

        renderAuthApp('/dashboard');

        expect(
            screen.getByRole('heading', {
                name: 'Test Dashboard'
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText('Test User')
        ).toBeInTheDocument();
    });

    test('redirects authenticated users away from login', async () => {
        sessionStorage.setItem(
            'notes_app_session',
            JSON.stringify(testSession)
        );

        renderAuthApp('/login');

        expect(
            await screen.findByRole('heading', {
                name: 'Test Dashboard'
            })
        ).toBeInTheDocument();
    });

    test('logs out and clears the session', async () => {
        const user = userEvent.setup();

        sessionStorage.setItem(
            'notes_app_session',
            JSON.stringify(testSession)
        );

        renderAuthApp('/dashboard');

        await user.click(
            screen.getByRole('button', {
                name: 'Logout'
            })
        );

        expect(
            await screen.findByRole('heading', {
                name: 'Welcome back'
            })
        ).toBeInTheDocument();

        expect(
            sessionStorage.getItem('notes_app_session')
        ).toBeNull();
    });

});
