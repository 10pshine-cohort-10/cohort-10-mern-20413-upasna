import type { RowDataPacket } from 'mysql2';

// Authenticated user information stored in JWT
export interface AuthenticatedUser {
    id: number;
    email: string;
}

// Extend Express Request with authenticated user information
declare global {
    namespace Express {
        interface Request {
            user?: AuthenticatedUser;
        }
    }
}

// Registration request body
export interface RegisterBody {
    name?: unknown;
    email?: unknown;
    password?: unknown;
}

// Login request body
export interface LoginBody {
    email?: unknown;
    password?: unknown;
}

// Note creation and update request body
export interface NoteBody {
    title?: unknown;
    content?: unknown;
    is_pinned?: unknown;
}

// User record returned from MySQL
export interface UserRow extends RowDataPacket {
    id: number;
    name: string;
    email: string;
    password: string;
}

// Public user information without password
export interface PublicUser {
    id: number;
    name: string;
    email: string;
}

// Note record returned from MySQL
export interface NoteRow extends RowDataPacket {
    id: number;
    user_id: number;
    title: string;
    content: string | null;
    is_pinned: 0 | 1;
    created_at: Date;
    updated_at: Date;
}

// Newly created note
export interface CreatedNote {
    id: number;
    user_id: number;
    title: string;
    content: string;
    is_pinned: 0 | 1;
}

// Note route parameters
export interface NoteParams {
    id: string;
}
