
import axios from 'axios';

import type { ApiErrorResponse } from '../types';

import { API_BASE_URL } from './apiConfig';

// Create a reusable Axios instance
const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 10000,
    headers: {
        common: {
            'Content-Type': 'application/json'
        }
    }
});

// Extract a user-friendly API error message
export function getApiErrorMessage(error: unknown): string {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
        const message = error.response?.data?.message;

        if (typeof message === 'string' && message.trim()) {
            return message;
        }

        if (error.code === 'ECONNABORTED') {
            return 'The request timed out. Please try again.';
        }

        if (!error.response) {
            return 'Unable to connect to the server. Please try again.';
        }
    }

    return 'Something went wrong. Please try again.';
}

export default api;
