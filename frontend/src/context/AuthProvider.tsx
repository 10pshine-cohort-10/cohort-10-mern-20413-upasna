
import {
    useState,
    useCallback,
    useMemo,
    useRef
} from 'react';

import type { ReactNode } from 'react';

import { AuthContext } from './AuthContext';

import type {
    AuthSession,
    LoginInput
} from '../types';

import { loginUser } from '../services/authService';

const SESSION_KEY = 'notes_app_session';

interface AuthProviderProps {
    children: ReactNode;
}

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function clearStoredSession(): void {
    try {
        sessionStorage.removeItem(SESSION_KEY);
    } catch {
        // Storage may be unavailable in the browser.
    }
}

// Retrieve an existing session safely
function loadSession(): AuthSession | null {
    try {
        const storedSession =
            sessionStorage.getItem(SESSION_KEY);

        if (!storedSession) {
            return null;
        }

        const session: unknown = JSON.parse(storedSession);

        if (!isRecord(session)) {
            clearStoredSession();
            return null;
        }

        const { token, user } = session;

        if (
            typeof token !== 'string' ||
            !token.trim() ||
            !isRecord(user)
        ) {
            clearStoredSession();
            return null;
        }

        const { id, name, email } = user;

        if (
            typeof id !== 'number' ||
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            typeof name !== 'string' ||
            typeof email !== 'string'
        ) {
            clearStoredSession();
            return null;
        }

        return {
            token,
            user: {
                id,
                name,
                email
            }
        };

    } catch {
        clearStoredSession();
        return null;
    }
}

// Provide authentication state throughout the application
export function AuthProvider({
    children
}: AuthProviderProps) {

    const [session, setSession] =
        useState<AuthSession | null>(loadSession);

    const loginAttempt = useRef(0);

    const login = useCallback(
        async (input: LoginInput): Promise<void> => {

            const attempt = ++loginAttempt.current;

            try {
                const response = await loginUser(input);

                // Ignore responses from older login attempts.
                if (attempt !== loginAttempt.current) {
                    return;
                }

                const newSession: AuthSession = {
                    user: response.user,
                    token: response.token
                };

                setSession(newSession);

                try {
                    sessionStorage.setItem(
                        SESSION_KEY,
                        JSON.stringify(newSession)
                    );
                } catch {
                    clearStoredSession();
                }

            } catch (error) {

                if (attempt !== loginAttempt.current) {
                    return;
                }

                if (error instanceof Error) {
                    throw error;
                }

                throw new Error('Login failed.', {
                    cause: error
                });
            }
        },
        []
    );

    const logout = useCallback((): void => {

        // Invalidate any login request still in progress.
        loginAttempt.current += 1;

        setSession(null);
        clearStoredSession();

    }, []);

    const contextValue = useMemo(() => ({
        user: session?.user ?? null,
        token: session?.token ?? null,
        isAuthenticated: session !== null,
        login,
        logout
    }), [session, login, logout]);

    return (
        <AuthContext.Provider value={contextValue}>
            {children}
        </AuthContext.Provider>
    );
}
