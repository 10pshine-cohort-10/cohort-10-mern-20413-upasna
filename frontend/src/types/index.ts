// Public user information
export interface User {
    id: number;
    name: string;
    email: string;
}

// Registration request
export interface RegisterInput {
    name: string;
    email: string;
    password: string;
}

// Login request
export interface LoginInput {
    email: string;
    password: string;
}

// Registration response
export interface RegisterResponse {
    success: true;
    message: string;
    user: User;
}

// Login response
export interface LoginResponse {
    success: true;
    message: string;
    token: string;
    user: User;
}

// Note returned from the database
export interface Note {
    id: number;
    user_id: number;
    title: string;
    content: string | null;
    // Missing only when using a backend version before the pinning migration.
    is_pinned?: 0 | 1;
    category?: string | null;
    tags?: string[];
    created_at: string;
    updated_at: string;
}

// Create and update note request
export interface NoteOrganization {
    category: string | null;
    tags: string[];
}

export interface NoteInput extends Partial<NoteOrganization> {
    title: string;
    content: string;
}

// Newly created note
export interface CreatedNote {
    id: number;
    user_id: number;
    title: string;
    content: string;
    is_pinned?: 0 | 1;
    category?: string | null;
    tags?: string[];
}

// Create note response
export interface CreateNoteResponse {
    success: true;
    message: string;
    note: CreatedNote;
}

// Retrieve all notes response
export interface NotesResponse {
    success: true;
    count: number;
    notes: Note[];
}

// Retrieve single note response
export interface NoteResponse {
    success: true;
    note: Note;
}

// Update and delete response
export interface MessageResponse {
    success: true;
    message: string;
}

// Backend error response
export interface ApiErrorResponse {
    success: false;
    message: string;
}

// Authenticated session information
export interface AuthSession {
    user: User;
    token: string;
}
