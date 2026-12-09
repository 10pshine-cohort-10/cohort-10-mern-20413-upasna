import type { Note, NoteInput } from '../types';
import { encodeNoteHtml, getNoteHtml } from './noteContent';
import { normalizeOrganization } from './noteOrganization';

export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
export const MAX_BACKUP_NOTES = 500;
const RICH_PREFIX = 'notes-rich-html:v1\n';

export interface BackupNote {
    input: NoteInput;
    pinned: boolean;
}

function record(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalid(index: number, reason: string): never {
    throw new Error(`Note ${index + 1}: ${reason}`);
}

function validateNote(value: unknown, index: number): BackupNote {
    if (!record(value)) return invalid(index, 'Invalid note.');
    const { title, content, category, tags, pinned } = value;
    if (typeof title !== 'string' || !title.trim() || Array.from(title.trim()).length > 255) {
        return invalid(index, 'Title must contain 1 to 255 characters.');
    }
    if (content !== null && typeof content !== 'string') {
        return invalid(index, 'Invalid content.');
    }
    if (category !== null && (typeof category !== 'string' || /\p{Cc}/u.test(category))) {
        return invalid(index, 'Invalid category.');
    }
    if (!Array.isArray(tags) || tags.length > 10 || tags.some(tag => typeof tag !== 'string' || !tag.trim() || /\p{Cc}/u.test(tag))) {
        return invalid(index, 'Invalid tags.');
    }
    if (typeof pinned !== 'boolean') return invalid(index, 'Invalid pin status.');
    const raw = typeof content === 'string' ? content : '';
    const input: NoteInput = {
        title: title.trim(),
        content: raw.startsWith(RICH_PREFIX) ? encodeNoteHtml(getNoteHtml(raw)) : raw,
        ...normalizeOrganization(typeof category === 'string' ? category : '', tags.join('\n'))
    };
    if (new TextEncoder().encode(JSON.stringify(input)).length > 95000) {
        return invalid(index, 'Note exceeds the supported size.');
    }
    return { input, pinned };
}

export function parseBackup(text: string): BackupNote[] {
    if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) {
        throw new Error('Backup exceeds 10 MB.');
    }
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error('Invalid JSON backup.');
    }
    if (!record(data) || data.format !== 'notes-app-backup' || data.version !== 1 || !Array.isArray(data.notes)) {
        throw new Error('Unsupported Notes App backup format.');
    }
    if (data.notes.length > MAX_BACKUP_NOTES) throw new Error('Backup exceeds 500 notes.');
    return data.notes.map((note, index) => validateNote(note, index));
}

export function createBackup(notes: readonly Note[]): string {
    if (notes.length > MAX_BACKUP_NOTES) throw new Error('Backup exceeds 500 notes.');
    const text = JSON.stringify({
        format: 'notes-app-backup',
        version: 1,
        notes: notes.map(note => ({
            title: note.title,
            content: note.content,
            category: note.category ?? null,
            tags: note.tags ?? [],
            pinned: note.is_pinned === 1
        }))
    }, null, 2);
    // Only export a backup that the importer can read.
    parseBackup(text);
    return text;
}

export function noteAsText(note: Note): string {
    const raw = note.content ?? '';
    let content = raw;
    if (raw.startsWith(RICH_PREFIX)) {
        const doc = new DOMParser().parseFromString(getNoteHtml(raw), 'text/html');
        for (const element of doc.body.querySelectorAll('br')) element.replaceWith('\n');
        for (const element of doc.body.querySelectorAll('p,h1,h2,h3,li,pre,blockquote,hr')) element.append('\n');
        content = (doc.body.textContent ?? '').trimEnd();
    }
    return `${note.title}\n\n${content}\n`;
}

export function downloadText(text: string, filename: string, mime: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    try {
        document.body.append(anchor);
        anchor.click();
    } finally {
        anchor.remove();
        // Allow the browser to start the download before revoking its URL.
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}
