import { describe, expect, test } from '@jest/globals';
import { collectLabels, normalizeOrganization, matchesOrganization } from '../src/utils/noteOrganization';
import type { Note } from '../src/types';

describe('Note organization helpers', () => {
    test('trims, normalizes and deduplicates labels without changing display spelling', () => {
        expect(normalizeOrganization(' Work ', ' FYP \nfyp\nResearch')).toEqual({ category: 'Work', tags: ['FYP', 'Research'] });
        expect(collectLabels(['Work', 'work', 'Personal'])).toEqual(['Personal', 'Work']);
    });
    test('clears blank labels', () => {
        expect(normalizeOrganization(' ', '\n')).toEqual({ category: null, tags: [] });
    });
    test('rejects oversized labels and excessive tags', () => {
        expect(() => normalizeOrganization('a'.repeat(61), '')).toThrow();
        expect(() => normalizeOrganization('', 'a'.repeat(41))).toThrow();
        expect(() => normalizeOrganization('', Array.from({ length: 11 }, (_, i) => String(i)).join('\n'))).toThrow();
    });
    test('combines case-insensitive filters and supports legacy notes', () => {
        const note: Note = { id: 1, user_id: 1, title: 'Note', content: null, created_at: '', updated_at: '', category: 'Work', tags: ['Task'] };
        expect(matchesOrganization(note, 'work', 'task')).toBe(true);
        expect(matchesOrganization(note, 'work', 'other')).toBe(false);
        expect(matchesOrganization({ ...note, category: undefined, tags: undefined }, '', null)).toBe(true);
    });
});
