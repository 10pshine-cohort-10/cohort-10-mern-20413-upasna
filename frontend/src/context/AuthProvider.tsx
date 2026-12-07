
import { useState, useCallback, useMemo } from 'react';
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

// Retrieve an existing session safely
function loadSession(): AuthSession | null {
    try {
        const storedSession =
            sessionStorage.getItem(SESSION_KEY);

        if (!storedSession) {
            return null;
        }

        const session = JSON.parse(storedSession);

        if (
            typeof session?.token !== 'string' ||
            !session.token.trim() ||
            typeof session.user?.id !== 'number' ||
            !Number.isSafeInteger(session.user.id) ||
            session.user.id <= 0 ||
            typeof session.user.name !== 'string' ||
            typeof session.user.email !== 'string'
        ) {
            sessionStorage.removeItem(SESSION_KEY);
            return null;
        }

        return {
            token: session.token,
            user: {
                id: session.user.id,
                name: session.user.name,
                email: session.user.email
            }
        };

    } catch {
        return null;
    }
}

// Provide authentication state throughout the application
export function AuthProvider({
    children
}: AuthProviderProps) {

    const [session, setSession] =
        useState<AuthSession | null>(loadSession);

    // Authenticate the user
    const login = useCallback(
        async (input: LoginInput): Promise<void> => {
            try {
                const response = await loginUser(input);

                const newSession: AuthSession = {
                    user: response.user,
                    token: response.token
                };

                sessionStorage.setItem(
                    SESSION_KEY,
                    JSON.stringify(newSession)
                );

                setSession(newSession);

            } catch (error) {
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

    // Clear the authenticated session
    const logout = useCallback((): void => {
        try {
            sessionStorage.removeItem(SESSION_KEY);
        } finally {
            setSession(null);
        }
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
