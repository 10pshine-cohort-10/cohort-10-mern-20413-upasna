import type { Note } from '../types';
import { getNoteHtml } from './noteContent';

export const NOTE_SORT_OPTIONS = [
    { value: 'updated-desc', label: 'Recently updated' },
    { value: 'updated-asc', label: 'Oldest updated' },
    { value: 'created-desc', label: 'Newest created' },
    { value: 'created-asc', label: 'Oldest created' },
    { value: 'title-asc', label: 'Title A-Z' },
    { value: 'title-desc', label: 'Title Z-A' }
] as const;

export type NoteSort = typeof NOTE_SORT_OPTIONS[number]['value'];
export const DEFAULT_NOTE_SORT: NoteSort = 'updated-desc';

interface IndexedNote {
    note: Note;
    title: string;
    content: string;
}

function normalizeSearchText(text: string): string {
    return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

function getSearchableContent(content: string | null): string {
    // getNoteHtml sanitizes rich text and escapes legacy plain text.
    // Parse only that safe HTML in a detached document; never insert it into the page.
    const parsed = new DOMParser().parseFromString(getNoteHtml(content), 'text/html');

    // Preserve boundaries between blocks and line breaks, but not inline formatting.
    parsed.body.querySelectorAll('p,h1,h2,h3,li,ul,ol,blockquote,pre,br,hr').forEach((element) => {
        element.after(' ');
    });

    return normalizeSearchText(parsed.body.textContent ?? '');
}

export function buildNoteSearchIndex(notes: readonly Note[]): IndexedNote[] {
    return notes.map((note) => ({
        note,
        title: normalizeSearchText(note.title),
        content: getSearchableContent(note.content)
    }));
}

function compareDates(first: string, second: string, ascending: boolean): number {
    const left = Date.parse(first);
    const right = Date.parse(second);

    // Invalid dates stay at the end in either direction.
    if (!Number.isFinite(left)) {
        return Number.isFinite(right) ? 1 : 0;
    }
    if (!Number.isFinite(right)) {
        return -1;
    }

    return ascending ? left - right : right - left;
}

function compareNotes(first: Note, second: Note, sortOrder: NoteSort): number {
    switch (sortOrder) {
        case 'title-asc':
            return first.title.localeCompare(second.title, undefined, { sensitivity: 'base' });
        case 'title-desc':
            return second.title.localeCompare(first.title, undefined, { sensitivity: 'base' });
        case 'created-asc':
            return compareDates(first.created_at, second.created_at, true);
        case 'created-desc':
            return compareDates(first.created_at, second.created_at, false);
        case 'updated-asc':
            return compareDates(first.updated_at, second.updated_at, true);
        case 'updated-desc':
            return compareDates(first.updated_at, second.updated_at, false);
    }
}

export function filterAndSortNotes(
    index: readonly IndexedNote[],
    query: string,
    sortOrder: NoteSort
): Note[] {
    const normalizedQuery = normalizeSearchText(query);

    // Filter/map returns a new array, so sorting cannot mutate the original state.
    return index
        .filter((item) => item.title.includes(normalizedQuery) || item.content.includes(normalizedQuery))
        .map((item) => item.note)
        .sort((first, second) => compareNotes(first, second, sortOrder));
}
