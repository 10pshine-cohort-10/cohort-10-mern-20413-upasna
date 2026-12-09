
import {
    describe,
    expect,
    test,
    jest
} from '@jest/globals';

import {
    AxiosError,
    AxiosHeaders
} from 'axios';

import api, {
    getApiErrorMessage
} from '../src/services/api';

// Mock only the Vite environment configuration
jest.mock('../src/services/apiConfig', () => ({
    API_BASE_URL: 'http://localhost:5000/api'
}));

function createResponseError(data: unknown): AxiosError {
    return new AxiosError(
        'Request failed.',
        'ERR_BAD_REQUEST',
        undefined,
        undefined,
        {
            data,
            status: 400,
            statusText: 'Bad Request',
            headers: {},
            config: {
                headers: new AxiosHeaders()
            }
        }
    );
}

describe('Axios configuration', () => {

    test('uses the correct backend base URL', () => {
        expect(api.defaults.baseURL).toBe(
            'http://localhost:5000/api'
        );
    });

    test('configures a request timeout', () => {
        expect(api.defaults.timeout).toBe(10000);
    });

    test('configures JSON content type', () => {
        expect(
            api.defaults.headers.common['Content-Type']
        ).toBe('application/json');
    });

});

describe('API error handling', () => {

    test('returns the backend error message', () => {
        const error = createResponseError({
            success: false,
            message: 'Invalid email or password.'
        });

        expect(getApiErrorMessage(error)).toBe(
            'Invalid email or password.'
        );
    });

    test('handles request timeout errors', () => {
        const error = new AxiosError(
            'Timeout',
            'ECONNABORTED'
        );

        expect(getApiErrorMessage(error)).toBe(
            'The request timed out. Please try again.'
        );
    });

    test('handles network connection errors', () => {
        const error = new AxiosError(
            'Network Error',
            'ERR_NETWORK'
        );

        expect(getApiErrorMessage(error)).toBe(
            'Unable to connect to the server. Please try again.'
        );
    });

    test('handles an empty backend error message', () => {
        const error = createResponseError({
            success: false,
            message: ''
        });

        expect(getApiErrorMessage(error)).toBe(
            'Something went wrong. Please try again.'
        );
    });

    test('handles whitespace-only backend messages', () => {
        const error = createResponseError({
            success: false,
            message: '   '
        });

        expect(getApiErrorMessage(error)).toBe(
            'Something went wrong. Please try again.'
        );
    });

    test('handles missing backend error messages', () => {
        const error = createResponseError({});

        expect(getApiErrorMessage(error)).toBe(
            'Something went wrong. Please try again.'
        );
    });

    test('handles non-Axios errors safely', () => {
        expect(
            getApiErrorMessage(new Error('Internal error'))
        ).toBe(
            'Something went wrong. Please try again.'
        );
    });

    test('handles unexpected error values', () => {
        expect(getApiErrorMessage(null)).toBe(
            'Something went wrong. Please try again.'
        );
    });

});
