
import {
    describe,
    expect,
    test,
    jest,
    beforeEach
} from '@jest/globals';

import { AxiosHeaders } from 'axios';
import type { AxiosResponse } from 'axios';

import api from '../src/services/api';

import {
    registerUser,
    loginUser
} from '../src/services/authService';

import {
    createNote,
    getAllNotes,
    getNoteById,
    updateNote,
    deleteNote
} from '../src/services/noteService';

// Mock Axios API instance
jest.mock('../src/services/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        delete: jest.fn()
    }
}));

const mockedApi = jest.mocked(api);

const token = 'mock-test-token';

const authConfig = {
    headers: {
        Authorization: `Bearer ${token}`
    }
};

const testUser = {
    id: 1,
    name: 'Test User',
    email: 'test@example.com'
};

const noteInput = {
    title: 'Test Note',
    content: 'This is a test note.'
};

const testNote = {
    id: 1,
    user_id: 1,
    ...noteInput,
    created_at: '2026-12-06T12:00:00.000Z',
    updated_at: '2026-12-06T12:00:00.000Z'
};

// Create a mock Axios response
function makeResponse<T>(
    data: T,
    status = 200
): AxiosResponse<T> {
    return {
        data,
        status,
        statusText: status === 201 ? 'Created' : 'OK',
        headers: {},
        config: {
            headers: new AxiosHeaders()
        }
    };
}

beforeEach(() => {
    mockedApi.get.mockReset();
    mockedApi.post.mockReset();
    mockedApi.put.mockReset();
    mockedApi.delete.mockReset();
});

describe('Authentication API service', () => {

    test('sends registration request correctly', async () => {

        const input = {
            name: testUser.name,
            email: testUser.email,
            password: 'TestPass123!'
        };

        const response = {
            success: true,
            message: 'Account registered successfully!',
            user: testUser
        };

        mockedApi.post.mockResolvedValue(
            makeResponse(response, 201)
        );

        const result = await registerUser(input);

        expect(mockedApi.post).toHaveBeenCalledWith(
            '/auth/register',
            input
        );

        expect(result).toEqual(response);
    });

    test('sends login request correctly', async () => {

        const input = {
            email: testUser.email,
            password: 'TestPass123!'
        };

        const response = {
            success: true,
            message: 'Login successful!',
            token,
            user: testUser
        };

        mockedApi.post.mockResolvedValue(
            makeResponse(response)
        );

        const result = await loginUser(input);

        expect(mockedApi.post).toHaveBeenCalledWith(
            '/auth/login',
            input
        );

        expect(result).toEqual(response);
    });

});

describe('Notes API service', () => {

    test('creates a note with authorization', async () => {

        const response = {
            success: true,
            message: 'Note created successfully!',
            note: {
                id: 1,
                user_id: 1,
                ...noteInput
            }
        };

        mockedApi.post.mockResolvedValue(
            makeResponse(response, 201)
        );

        const result = await createNote(noteInput, token);

        expect(mockedApi.post).toHaveBeenCalledWith(
            '/notes',
            noteInput,
            authConfig
        );

        expect(result).toEqual(response);
    });

    test('retrieves all notes with authorization', async () => {

        const response = {
            success: true,
            count: 1,
            notes: [testNote]
        };

        mockedApi.get.mockResolvedValue(
            makeResponse(response)
        );

        const result = await getAllNotes(token);

        expect(mockedApi.get).toHaveBeenCalledWith(
            '/notes',
            authConfig
        );

        expect(result).toEqual(response);
    });

    test('retrieves a single note correctly', async () => {

        const response = {
            success: true,
            note: testNote
        };

        mockedApi.get.mockResolvedValue(
            makeResponse(response)
        );

        const result = await getNoteById(1, token);

        expect(mockedApi.get).toHaveBeenCalledWith(
            '/notes/1',
            authConfig
        );

        expect(result).toEqual(response);
    });

    test('updates an existing note correctly', async () => {

        const input = {
            title: 'Updated Note',
            content: 'Updated content.'
        };

        const response = {
            success: true,
            message: 'Note updated successfully!'
        };

        mockedApi.put.mockResolvedValue(
            makeResponse(response)
        );

        const result = await updateNote(
            1,
            input,
            token
        );

        expect(mockedApi.put).toHaveBeenCalledWith(
            '/notes/1',
            input,
            authConfig
        );

        expect(result).toEqual(response);
    });

    test('deletes a note correctly', async () => {

        const response = {
            success: true,
            message: 'Note deleted successfully!'
        };

        mockedApi.delete.mockResolvedValue(
            makeResponse(response)
        );

        const result = await deleteNote(1, token);

        expect(mockedApi.delete).toHaveBeenCalledWith(
            '/notes/1',
            authConfig
        );

        expect(result).toEqual(response);
    });

});

describe('API service exception handling', () => {

    type HttpMethod = 'get' | 'post' | 'put' | 'delete';

    const failureCases: Array<[
        string,
        HttpMethod,
        () => Promise<unknown>
    ]> = [
        [
            'registration',
            'post',
            () => registerUser({
                name: testUser.name,
                email: testUser.email,
                password: 'TestPass123!'
            })
        ],
        [
            'login',
            'post',
            () => loginUser({
                email: testUser.email,
                password: 'TestPass123!'
            })
        ],
        [
            'note creation',
            'post',
            () => createNote(noteInput, token)
        ],
        [
            'notes retrieval',
            'get',
            () => getAllNotes(token)
        ],
        [
            'single note retrieval',
            'get',
            () => getNoteById(1, token)
        ],
        [
            'note update',
            'put',
            () => updateNote(1, noteInput, token)
        ],
        [
            'note deletion',
            'delete',
            () => deleteNote(1, token)
        ]
    ];

    test.each(failureCases)(
        'handles %s request failure',
        async (_operation, method, action) => {

            const error = new Error('Request failed.');

            mockedApi[method].mockRejectedValue(error);

            await expect(action()).rejects.toBe(error);
        }
    );

    test('wraps unexpected non-Error exceptions', async () => {

        mockedApi.post.mockRejectedValue(
            'Unexpected failure'
        );

        await expect(
            createNote(noteInput, token)
        ).rejects.toThrow(
            'Note creation request failed.'
        );
    });

});
