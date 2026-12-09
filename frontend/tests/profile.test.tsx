import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ProfilePage } from '../src/pages/ProfilePage';
import { useAuth } from '../src/hooks/useAuth';
import { getProfile, updateProfile, changePassword } from '../src/services/profileService';

jest.mock('../src/hooks/useAuth', () => ({ useAuth: jest.fn() }));
jest.mock('../src/services/profileService', () => ({ getProfile: jest.fn(), updateProfile: jest.fn(), changePassword: jest.fn() }));
jest.mock('../src/services/api', () => ({ getApiErrorMessage: (error: unknown) => error instanceof Error ? error.message : 'Request failed.' }));
const logout = jest.fn();
const logoutIfCurrent = jest.fn<() => boolean>();
const profile = { id: 1, name: 'Test User', email: 'test@example.com', created_at: '2026-12-01T00:00:00Z' };
beforeEach(() => {
    jest.resetAllMocks();
    logoutIfCurrent.mockImplementation(() => { logout(); return true; });
    jest.mocked(useAuth).mockReturnValue({ user: profile, token: 'test-token', isAuthenticated: true, login: async () => {}, logout, logoutIfCurrent });
    jest.mocked(getProfile).mockResolvedValue({ success: true, profile });
    jest.mocked(updateProfile).mockResolvedValue({ success: true, profile });
    jest.mocked(changePassword).mockResolvedValue({ success: true, message: 'Saved' });
});
function openProfile() {
    render(<MemoryRouter initialEntries={['/profile']}><Routes><Route path="/profile" element={<ProfilePage />} /><Route path="/login" element={<h1>Sign in again</h1>} /><Route path="/dashboard" element={<h1>Notes workspace</h1>} /></Routes></MemoryRouter>);
    return userEvent.setup();
}
describe('Profile management', () => {
    test('resets the initiating session when a successful save finishes after leaving the page', async () => {
        let complete!: (value: Awaited<ReturnType<typeof updateProfile>>) => void;
        jest.mocked(updateProfile).mockReturnValue(new Promise(resolve => { complete = resolve; }));
        const user = openProfile();
        await user.type(await screen.findByLabelText('Confirm current password'), 'TestPass123!');
        await user.click(screen.getByRole('button', { name: 'Save changes' }));
        expect(updateProfile).toHaveBeenCalledTimes(1);
        await user.click(screen.getByRole('link', { name: 'Back to notes' }));
        expect(await screen.findByRole('heading', { name: 'Notes workspace' })).toBeInTheDocument();
        await act(async () => { complete({ success: true, profile }); });
        expect(logoutIfCurrent).toHaveBeenCalledTimes(1);
        expect(logout).toHaveBeenCalledTimes(1);
    });

    test('does not redirect or sign out a replacement session after an old save', async () => {
        logoutIfCurrent.mockReturnValue(false);
        const user = openProfile();
        await user.type(await screen.findByLabelText('Confirm current password'), 'TestPass123!');
        await user.click(screen.getByRole('button', { name: 'Save changes' }));
        await waitFor(() => expect(logoutIfCurrent).toHaveBeenCalledTimes(1));
        expect(logout).not.toHaveBeenCalled();
        expect(screen.getByRole('heading', { name: 'My Profile' })).toBeInTheDocument();
    });
    test('loads account information with the session token', async () => {
        openProfile();
        expect(await screen.findByLabelText('Full name')).toHaveValue('Test User');
        expect(screen.getByLabelText('Email address')).toHaveValue('test@example.com');
        expect(getProfile).toHaveBeenCalledWith('test-token');
    });
    test('updates identity and signs out after success', async () => {
        const user = openProfile();
        const name = await screen.findByLabelText('Full name');
        await user.clear(name);
        await user.type(name, 'Updated User');
        await user.type(screen.getByLabelText('Confirm current password'), 'TestPass123!');
        await user.click(screen.getByRole('button', { name: 'Save changes' }));
        expect(updateProfile).toHaveBeenCalledWith({ name: 'Updated User', email: 'test@example.com', currentPassword: 'TestPass123!' }, 'test-token');
        expect(await screen.findByRole('heading', { name: 'Sign in again' })).toBeInTheDocument();
        expect(logout).toHaveBeenCalledTimes(1);
    });
    test('keeps the session and reports rejected account changes', async () => {
        jest.mocked(updateProfile).mockRejectedValue(new Error('Current password is incorrect.'));
        const user = openProfile();
        await user.type(await screen.findByLabelText('Confirm current password'), 'WrongPassword!');
        await user.click(screen.getByRole('button', { name: 'Save changes' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect.');
        expect(logout).not.toHaveBeenCalled();
    });
    test('rejects mismatched new passwords without calling the API', async () => {
        const user = openProfile();
        await user.type(await screen.findByLabelText('Current password', { exact: true }), 'TestPass123!');
        await user.type(screen.getByLabelText('New password', { exact: true }), 'NewPass123!');
        await user.type(screen.getByLabelText('Confirm new password'), 'Different123!');
        await user.click(screen.getByRole('button', { name: 'Change password' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('New passwords do not match.');
        expect(changePassword).not.toHaveBeenCalled();
    });
    test('changes password and requires a fresh login', async () => {
        const user = openProfile();
        await user.type(await screen.findByLabelText('Current password', { exact: true }), 'TestPass123!');
        await user.type(screen.getByLabelText('New password', { exact: true }), 'NewPass123!');
        await user.type(screen.getByLabelText('Confirm new password'), 'NewPass123!');
        await user.click(screen.getByRole('button', { name: 'Change password' }));
        expect(changePassword).toHaveBeenCalledWith({ currentPassword: 'TestPass123!', newPassword: 'NewPass123!' }, 'test-token');
        await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
    });
});
