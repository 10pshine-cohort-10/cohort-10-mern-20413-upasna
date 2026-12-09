
import { useState } from 'react';
import type { FormEvent } from 'react';

import { Link, useLocation } from 'react-router-dom';

import {
    BookOpen,
    Eye,
    EyeOff
} from 'lucide-react';

import { useAuth } from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/api';
import { isProfileUpdatedState } from '../utils/profileNavigation';

import '../styles/auth.css';
import '../styles/profile.css';

export function LoginPage() {
    const { login } = useAuth();
    const location = useLocation();
    const state: unknown = location.state;
    const profileUpdated = isProfileUpdatedState(state);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();

        if (loading) {
            return;
        }

        setError('');

        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail || !password) {
            setError('Please enter your email and password.');
            return;
        }

        if (Array.from(cleanEmail).length > 150) {
            setError('Email must not exceed 150 characters.');
            return;
        }

        if (new TextEncoder().encode(password).length > 72) {
            setError('Password exceeds the allowed length.');
            return;
        }

        setLoading(true);

        try {
            await login({
                email: cleanEmail,
                password
            });

        } catch (error) {
            setError(getApiErrorMessage(error));

        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="auth-page">

            <section className="auth-card">

                <div className="auth-brand">
                    <BookOpen size={30} />
                    <span>Notes App</span>
                </div>

                <div className="auth-heading">
                    <h1>Welcome back</h1>
                    <p>
                        Sign in to access your personal workspace.
                    </p>
                </div>

                {profileUpdated && (
                    <p className="profile-login-notice" role="status">
                        Account updated. Please sign in with your updated details.
                    </p>
                )}

                {error && (
                    <div className="auth-error" role="alert">
                        {error}
                    </div>
                )}

                <form
                    className="auth-form"
                    onSubmit={handleSubmit}
                >

                    <div className="form-group">

                        <label htmlFor="email">
                            Email address
                        </label>

                        <input
                            id="email"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(event) =>
                                setEmail(event.target.value)
                            }
                            autoComplete="email"
                            required
                            disabled={loading}
                        />

                    </div>

                    <div className="form-group">

                        <label htmlFor="password">
                            Password
                        </label>

                        <div className="password-field">

                            <input
                                id="password"
                                type={
                                    showPassword
                                        ? 'text'
                                        : 'password'
                                }
                                placeholder="Enter your password"
                                value={password}
                                onChange={(event) =>
                                    setPassword(event.target.value)
                                }
                                autoComplete="current-password"
                                required
                                disabled={loading}
                            />

                            <button
                                type="button"
                                className="password-toggle"
                                aria-label={
                                    showPassword
                                        ? 'Hide password'
                                        : 'Show password'
                                }
                                onClick={() =>
                                    setShowPassword(!showPassword)
                                }
                            >
                                {showPassword
                                    ? <EyeOff size={19} />
                                    : <Eye size={19} />}
                            </button>

                        </div>

                    </div>

                    <button
                        type="submit"
                        className="auth-button"
                        disabled={loading}
                    >
                        {loading ? 'Signing in...' : 'Sign in'}
                    </button>

                </form>

                <p className="auth-footer">
                    Don't have an account?{' '}
                    <Link to="/register">
                        Create an account
                    </Link>
                </p>

            </section>

        </main>
    );
}
