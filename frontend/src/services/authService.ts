
import api from './api';

import type {
    RegisterInput,
    RegisterResponse,
    LoginInput,
    LoginResponse
} from '../types';

// Register a new user
export async function registerUser(
    input: RegisterInput
): Promise<RegisterResponse> {
    try {
        const response = await api.post<RegisterResponse>(
            '/auth/register',
            input
        );

        return response.data;

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Registration request failed.', {
            cause: error
        });
    }
}

// Login an existing user
export async function loginUser(
    input: LoginInput
): Promise<LoginResponse> {
    try {
        const response = await api.post<LoginResponse>(
            '/auth/login',
            input
        );

        return response.data;

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Login request failed.', {
            cause: error
        });
    }
}
