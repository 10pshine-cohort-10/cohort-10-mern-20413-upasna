import type { Note, NoteOrganization } from '../types';

export function labelKey(value: string): string {
    return value.trim().normalize('NFC').toLowerCase();
}

export function normalizeOrganization(category: string, tagText: string): NoteOrganization {
    const cleanCategory = category.trim().normalize('NFC');
    const tags = tagText.split(/\r?\n/).map(tag => tag.trim().normalize('NFC')).filter(Boolean);
    if (Array.from(cleanCategory).length > 60 || /\p{Cc}/u.test(cleanCategory)) {
        throw new Error('Category must be at most 60 characters without control characters.');
    }
    if (tags.length > 10 || tags.some(tag => Array.from(tag).length > 40 || /\p{Cc}/u.test(tag))) {
        throw new Error('Enter up to 10 tags, each at most 40 characters, one per line.');
    }
    const unique = new Map<string, string>();
    for (const tag of tags) {
        if (!unique.has(labelKey(tag))) unique.set(labelKey(tag), tag);
    }
    return { category: cleanCategory || null, tags: [...unique.values()] };
}

export function collectLabels(labels: readonly string[]): string[] {
    const unique = new Map<string, string>();
    for (const label of labels) {
        if (label && !unique.has(labelKey(label))) unique.set(labelKey(label), label);
    }
    return [...unique.values()].sort((a, b) => a.localeCompare(b));
}

// null = all categories, empty string = uncategorized.
export function matchesOrganization(note: Note, category: string | null, tag: string | null): boolean {
    return (category === null || labelKey(note.category ?? '') === category) &&
        (tag === null || (note.tags ?? []).some(value => labelKey(value) === tag));
}
