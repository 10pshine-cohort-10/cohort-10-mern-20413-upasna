import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, UserRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/api';
import { getProfile, updateProfile, changePassword } from '../services/profileService';
import type { Profile } from '../services/profileService';
import type { ProfileNavigationState } from '../utils/profileNavigation';
import '../styles/profile.css';

export function ProfilePage() {
    const { user, token } = useAuth();
    return <ProfileSession key={JSON.stringify([user?.id, token])} />;
}

function ProfileSession() {
    const { token, logoutIfCurrent } = useAuth();
    const navigate = useNavigate();
    const active = useRef(false);
    const pending = useRef(false);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [identityPassword, setIdentityPassword] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);

    useLayoutEffect(() => {
        active.current = true;
        return () => { active.current = false; };
    }, []);

    useEffect(() => {
        let current = true;
        async function load() {
            if (!token) return;
            try {
                const result = await getProfile(token);
                if (!current || !active.current) return;
                setProfile(result.profile);
                setName(result.profile.name);
                setEmail(result.profile.email);
            } catch (failure) {
                if (!current || !active.current) return;
                if (axios.isAxiosError(failure) && failure.response?.status === 401) logoutIfCurrent();
                else setError(getApiErrorMessage(failure));
            } finally {
                if (current && active.current) setLoading(false);
            }
        }
        void load();
        return () => { current = false; };
    }, [token, logoutIfCurrent, retry]);

    async function save(operation: (sessionToken: string) => Promise<unknown>) {
        if (pending.current || !token) return;
        pending.current = true;
        setSaving(true);
        setError('');
        try {
            await operation(token);
            if (!logoutIfCurrent()) return;
            // Protected routes also redirect when an unmounted page resets its session.
            if (active.current) {
                const state: ProfileNavigationState = { profileUpdated: true };
                await navigate('/login', { replace: true, state });
            }
        } catch (failure) {
            if (!active.current) return;
            if (axios.isAxiosError(failure) && failure.response?.status === 401) logoutIfCurrent();
            else setError(getApiErrorMessage(failure));
        } finally {
            pending.current = false;
            if (active.current) setSaving(false);
        }
    }

    function saveIdentity(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!name.trim() || Array.from(name.trim()).length > 100 || Array.from(email.trim()).length > 150 ||
            !identityPassword || new TextEncoder().encode(identityPassword).length > 72) {
            setError('Enter a valid name, email and current password.');
            return;
        }
        void save(sessionToken => updateProfile({ name: name.trim(), email: email.trim(), currentPassword: identityPassword }, sessionToken));
    }

    function savePassword(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (newPassword !== confirmPassword) {
            setError('New passwords do not match.');
            return;
        }
        if (!currentPassword || new TextEncoder().encode(currentPassword).length > 72 ||
            newPassword.length < 8 || new TextEncoder().encode(newPassword).length > 72 || newPassword === currentPassword) {
            setError('Choose a different password with at least 8 characters and at most 72 UTF-8 bytes.');
            return;
        }
        void save(sessionToken => changePassword({ currentPassword, newPassword }, sessionToken));
    }

    const created = profile ? new Date(profile.created_at) : null;
    const memberSince = created && !Number.isNaN(created.getTime()) ? created.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Unavailable';
    return (
        <main className="profile-page">
            <Link className="profile-back" to="/dashboard"><ArrowLeft size={18} aria-hidden="true" /> Back to notes</Link>
            <header className="profile-heading"><h1>My Profile</h1><p>Manage your personal information and account security.</p></header>
            {error && <div className="profile-error" role="alert">{error}</div>}
            {loading ? <p role="status">Loading profile...</p> : !profile ? (
                <button className="profile-primary" type="button" onClick={() => { setLoading(true); setError(''); setRetry(value => value + 1); }}>Try again</button>
            ) : <>
                <section className="profile-overview">
                    <div className="profile-avatar"><UserRound size={30} aria-hidden="true" /></div>
                    <div><h2>{profile.name}</h2><p>{profile.email}</p><small>Member since {memberSince}</small></div>
                </section>
                <p className="profile-hint">For your security, you will sign in again after saving account changes.</p>
                <div className="profile-grid">
                    <section className="profile-card">
                        <h2><UserRound size={21} aria-hidden="true" /> Personal information</h2>
                        <form onSubmit={saveIdentity}>
                            <fieldset disabled={saving}>
                                <label htmlFor="profile-name">Full name</label>
                                <input id="profile-name" value={name} onChange={event => setName(event.target.value)} required autoComplete="name" />
                                <label htmlFor="profile-email">Email address</label>
                                <input id="profile-email" type="email" value={email} onChange={event => setEmail(event.target.value)} required autoComplete="email" />
                                <label htmlFor="profile-identity-password">Confirm current password</label>
                                <input id="profile-identity-password" type="password" value={identityPassword} onChange={event => setIdentityPassword(event.target.value)} required autoComplete="current-password" />
                                <button type="submit" className="profile-primary">{saving ? 'Saving...' : 'Save changes'}</button>
                            </fieldset>
                        </form>
                    </section>
                    <section className="profile-card profile-security">
                        <h2><ShieldCheck size={21} aria-hidden="true" /> Account security</h2>
                        <form onSubmit={savePassword}>
                            <fieldset disabled={saving}>
                                <label htmlFor="profile-current-password">Current password</label>
                                <input id="profile-current-password" type="password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} required autoComplete="current-password" />
                                <label htmlFor="profile-new-password">New password</label>
                                <input id="profile-new-password" type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} required autoComplete="new-password" />
                                <label htmlFor="profile-confirm-password">Confirm new password</label>
                                <input id="profile-confirm-password" type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required autoComplete="new-password" />
                                <button type="submit" className="profile-primary">{saving ? 'Saving...' : 'Change password'}</button>
                            </fieldset>
                        </form>
                    </section>
                </div>
            </>}
        </main>
    );
}
