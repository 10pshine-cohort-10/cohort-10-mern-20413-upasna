
import {
    describe,
    expect,
    test,
    jest,
    beforeEach,
    afterEach
} from '@jest/globals';

import {
    renderHook,
    act
} from '@testing-library/react';

import { AuthProvider } from '../src/context/AuthProvider';
import { useAuth } from '../src/hooks/useAuth';
import { loginUser } from '../src/services/authService';

import type {
    LoginResponse
} from '../src/types';

jest.mock('../src/services/authService', () => ({
    loginUser: jest.fn()
}));

const mockedLogin = jest.mocked(loginUser);

const SESSION_KEY = 'notes_app_session';

const firstAccount: LoginResponse = {
    success: true,
    message: 'Login successful.',
    token: 'first-user-token',
    user: {
        id: 1,
        name: 'First User',
        email: 'first@example.com'
    }
};

const secondAccount: LoginResponse = {
    success: true,
    message: 'Login successful.',
    token: 'second-user-token',
    user: {
        id: 2,
        name: 'Second User',
        email: 'second@example.com'
    }
};

function deferredResponse<T>() {
    let resolve!: (value: T) => void;

    const promise = new Promise<T>((resolvePromise) => {
        resolve = resolvePromise;
    });

    return { promise, resolve };
}

beforeEach(() => {
    sessionStorage.clear();
    mockedLogin.mockReset();
});

afterEach(() => {
    jest.restoreAllMocks();
    sessionStorage.clear();
});

describe('Authentication session safety', () => {
    test('resets only the session bound to the guard, even for repeated credentials', async () => {
        mockedLogin.mockResolvedValue(firstAccount);
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
        const input = { email: firstAccount.user.email, password: 'TestPass123!' };
        await act(async () => { await result.current.login(input); });
        const originalReset = result.current.logoutIfCurrent;
        act(() => { result.current.logout(); });
        await act(async () => { await result.current.login(input); });
        act(() => { expect(originalReset()).toBe(false); });
        expect(result.current.isAuthenticated).toBe(true);
        expect(result.current.token).toBe(firstAccount.token);
        expect(sessionStorage.getItem(SESSION_KEY)).not.toBeNull();
        act(() => { expect(result.current.logoutIfCurrent()).toBe(true); });
        expect(result.current.isAuthenticated).toBe(false);
        expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    });

    const invalidSessions = [
        '{invalid-json',
        'null',
        JSON.stringify({
            token: 'test-token',
            user: {
                id: '1',
                name: 'Test User',
                email: 'test@example.com'
            }
        }),
        JSON.stringify({
            token: '   ',
            user: firstAccount.user
        })
    ];

    test.each(invalidSessions)(
        'rejects invalid stored session: %s',
        (storedSession) => {

            sessionStorage.setItem(
                SESSION_KEY,
                storedSession
            );

            const { result } = renderHook(
                () => useAuth(),
                { wrapper: AuthProvider }
            );

            expect(result.current.isAuthenticated)
                .toBe(false);

            expect(result.current.user).toBeNull();
            expect(result.current.token).toBeNull();

            expect(
                sessionStorage.getItem(SESSION_KEY)
            ).toBeNull();
        }
    );

    test('ignores an older login response', async () => {

        const first = deferredResponse<LoginResponse>();
        const second = deferredResponse<LoginResponse>();

        mockedLogin
            .mockReturnValueOnce(first.promise)
            .mockReturnValueOnce(second.promise);

        const { result } = renderHook(
            () => useAuth(),
            { wrapper: AuthProvider }
        );

        let firstLogin = Promise.resolve();
        let secondLogin = Promise.resolve();

        act(() => {
            firstLogin = result.current.login({
                email: firstAccount.user.email,
                password: 'TestPass123!'
            });

            secondLogin = result.current.login({
                email: secondAccount.user.email,
                password: 'TestPass456!'
            });
        });

        await act(async () => {
            second.resolve(secondAccount);
            await secondLogin;
        });

        expect(result.current.user)
            .toEqual(secondAccount.user);

        await act(async () => {
            first.resolve(firstAccount);
            await firstLogin;
        });

        expect(result.current.user)
            .toEqual(secondAccount.user);

        expect(result.current.token)
            .toBe(secondAccount.token);

        expect(
            JSON.parse(
                sessionStorage.getItem(SESSION_KEY) ?? '{}'
            )
        ).toEqual({
            user: secondAccount.user,
            token: secondAccount.token
        });
    });

    test('ignores a pending login after logout', async () => {

        const pending = deferredResponse<LoginResponse>();

        mockedLogin.mockReturnValue(pending.promise);

        const { result } = renderHook(
            () => useAuth(),
            { wrapper: AuthProvider }
        );

        let loginPromise = Promise.resolve();

        act(() => {
            loginPromise = result.current.login({
                email: firstAccount.user.email,
                password: 'TestPass123!'
            });
        });

        act(() => {
            result.current.logout();
        });

        await act(async () => {
            pending.resolve(firstAccount);
            await loginPromise;
        });

        expect(result.current.isAuthenticated)
            .toBe(false);

        expect(result.current.user).toBeNull();
        expect(result.current.token).toBeNull();

        expect(
            sessionStorage.getItem(SESSION_KEY)
        ).toBeNull();
    });

    test('allows successful login when storage fails', async () => {

        mockedLogin.mockResolvedValue(firstAccount);

        jest.spyOn(Storage.prototype, 'setItem')
            .mockImplementation(() => {
                throw new Error('Storage unavailable.');
            });

        const { result } = renderHook(
            () => useAuth(),
            { wrapper: AuthProvider }
        );

        await act(async () => {
            await result.current.login({
                email: firstAccount.user.email,
                password: 'TestPass123!'
            });
        });

        expect(result.current.isAuthenticated)
            .toBe(true);

        expect(result.current.user)
            .toEqual(firstAccount.user);

        expect(result.current.token)
            .toBe(firstAccount.token);
    });

    test('clears in-memory authentication when storage removal fails', () => {

        sessionStorage.setItem(
            SESSION_KEY,
            JSON.stringify({
                user: firstAccount.user,
                token: firstAccount.token
            })
        );

        const { result } = renderHook(
            () => useAuth(),
            { wrapper: AuthProvider }
        );

        expect(result.current.isAuthenticated)
            .toBe(true);

        jest.spyOn(Storage.prototype, 'removeItem')
            .mockImplementation(() => {
                throw new Error('Storage unavailable.');
            });

        act(() => {
            result.current.logout();
        });

        expect(result.current.isAuthenticated)
            .toBe(false);

        expect(result.current.user).toBeNull();
        expect(result.current.token).toBeNull();
    });
});
