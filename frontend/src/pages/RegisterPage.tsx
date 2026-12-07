
import { useState } from 'react';
import type { FormEvent } from 'react';

import { Link } from 'react-router-dom';
import {
    NotebookPen,
    Eye,
    EyeOff,
    CheckCircle2
} from 'lucide-react';

import { registerUser } from '../services/authService';
import { getApiErrorMessage } from '../services/api';

import '../styles/auth.css';

export function RegisterPage() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();

        if (loading) {
            return;
        }

        setError('');

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanName || !cleanEmail || !password) {
            setError('Please complete all required fields.');
            return;
        }

        if (Array.from(cleanName).length > 100) {
            setError('Name must not exceed 100 characters.');
            return;
        }

        if (Array.from(cleanEmail).length > 150) {
            setError('Email must not exceed 150 characters.');
            return;
        }

        if (password.length < 8) {
            setError(
                'Password must be at least 8 characters long.'
            );
            return;
        }

        if (new TextEncoder().encode(password).length > 72) {
            setError(
                'Password must not exceed 72 UTF-8 bytes.'
            );
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);

        try {
            await registerUser({
                name: cleanName,
                email: cleanEmail,
                password
            });

            setPassword('');
            setConfirmPassword('');
            setSuccess(true);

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
                    <NotebookPen size={30} />
                    <span>Notes App</span>
                </div>

                {success ? (
                    <div className="auth-success">

                        <CheckCircle2 size={52} />

                        <h1>Account created!</h1>

                        <p role="status">
                            Your account has been registered
                            successfully. You can now sign in.
                        </p>

                        <Link
                            to="/login"
                            className="auth-button"
                        >
                            Continue to login
                        </Link>

                    </div>
                ) : (
                    <>
                        <div className="auth-heading">
                            <h1>Create your account</h1>
                            <p>
                                A little space for all your
                                big ideas.
                            </p>
                        </div>

                        {error && (
                            <div
                                className="auth-error"
                                role="alert"
                            >
                                {error}
                            </div>
                        )}

                        <form
                            className="auth-form"
                            onSubmit={handleSubmit}
                        >

                            <div className="form-group">
                                <label htmlFor="name">
                                    Full name
                                </label>

                                <input
                                    id="name"
                                    type="text"
                                    placeholder="Enter your full name"
                                    value={name}
                                    onChange={(event) =>
                                        setName(event.target.value)
                                    }
                                    autoComplete="name"
                                    required
                                    disabled={loading}
                                />
                            </div>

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
                                        placeholder="Create a password"
                                        value={password}
                                        onChange={(event) =>
                                            setPassword(
                                                event.target.value
                                            )
                                        }
                                        autoComplete="new-password"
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
                                            setShowPassword(
                                                !showPassword
                                            )
                                        }
                                    >
                                        {showPassword
                                            ? <EyeOff size={19} />
                                            : <Eye size={19} />}
                                    </button>
                                </div>

                                <small>
                                    At least 8 characters.
                                </small>
                            </div>

                            <div className="form-group">
                                <label htmlFor="confirmPassword">
                                    Confirm password
                                </label>

                                <input
                                    id="confirmPassword"
                                    type={
                                        showPassword
                                            ? 'text'
                                            : 'password'
                                    }
                                    placeholder="Confirm your password"
                                    value={confirmPassword}
                                    onChange={(event) =>
                                        setConfirmPassword(
                                            event.target.value
                                        )
                                    }
                                    autoComplete="new-password"
                                    required
                                    disabled={loading}
                                />
                            </div>

                            <button
                                type="submit"
                                className="auth-button"
                                disabled={loading}
                            >
                                {loading
                                    ? 'Creating account...'
                                    : 'Create account'}
                            </button>

                        </form>

                        <p className="auth-footer">
                            Already have an account?{' '}
                            <Link to="/login">
                                Sign in
                            </Link>
                        </p>
                    </>
                )}

            </section>
        </main>
    );
}
