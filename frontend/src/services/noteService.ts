import api from './api';

import type {
    NoteInput,
    NoteOrganization,
    CreateNoteResponse,
    NotesResponse,
    NoteResponse,
    MessageResponse
} from '../types';

// Generate authorization headers
function getAuthHeaders(token: string) {
    return {
        Authorization: `Bearer ${token}`
    };
}

// Create a new note
export async function createNote(
    input: NoteInput,
    token: string
): Promise<CreateNoteResponse> {
    try {
        const response = await api.post<CreateNoteResponse>(
            '/notes',
            input,
            {
                headers: getAuthHeaders(token)
            }
        );

        return response.data;

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note creation request failed.', {
            cause: error
        });
    }
}

// Retrieve all notes belonging to the logged-in user
export async function getAllNotes(
    token: string
): Promise<NotesResponse> {
    try {
        const response = await api.get<NotesResponse>(
            '/notes',
            {
                headers: getAuthHeaders(token)
            }
        );

        return response.data;

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Notes retrieval request failed.', {
            cause: error
        });
    }
}

// Retrieve a single note
export async function getNoteById(
    noteId: number,
    token: string
): Promise<NoteResponse> {
    try {
        const response = await api.get<NoteResponse>(
            `/notes/${noteId}`,
            {
                headers: getAuthHeaders(token)
            }
        );

        return response.data;

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note retrieval request failed.', {
            cause: error
        });
    }
}

// Update an existing note
export async function updateNote(
    noteId: number,
    input: NoteInput,
    token: string
): Promise<MessageResponse> {
    try {
        const response = await api.put<MessageResponse>(
            `/notes/${noteId}`,
            input,
            {
                headers: getAuthHeaders(token)
            }
        );

        return response.data;

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note update request failed.', {
            cause: error
        });
    }
}

// Delete an existing note
export async function deleteNote(
    noteId: number,
    token: string
): Promise<MessageResponse> {
    try {
        const response = await api.delete<MessageResponse>(
            `/notes/${noteId}`,
            {
                headers: getAuthHeaders(token)
            }
        );

        return response.data;

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note deletion request failed.', {
            cause: error
        });
    }
}

// Persist a note's pin status without changing its content
export async function setNotePinned(
    noteId: number,
    pinned: boolean,
    token: string
): Promise<MessageResponse> {
    try {
        const response = await api.patch<MessageResponse>(
            `/notes/${noteId}/pin`,
            { is_pinned: pinned },
            { headers: getAuthHeaders(token) }
        );

        return response.data;
    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error('Note pin request failed.', { cause: error });
    }
}

// Replace a note's labels without changing content or pin status.
export async function setNoteOrganization(
    noteId: number,
    organization: NoteOrganization,
    token: string
): Promise<MessageResponse> {
    try {
        const response = await api.patch<MessageResponse>(
            `/notes/${noteId}/organization`, organization,
            { headers: getAuthHeaders(token) }
        );
        return response.data;
    } catch (error) {
        if (error instanceof Error) throw error;
        throw new Error('Note organization request failed.', { cause: error });
    }
}
