import { describe, expect, test } from '@jest/globals';
import { createBackup, noteAsText, parseBackup } from '../src/utils/noteBackup';
import type { Note } from '../src/types';

const note: Note = {
    id: 11, user_id: 42, title: 'Project', content: 'notes-rich-html:v1\n<p><strong>Hello</strong></p>',
    category: 'Internship', tags: ['MERN'], is_pinned: 1,
    created_at: '2026-12-01', updated_at: '2026-12-02'
};
function backup(value: unknown): string {
    return JSON.stringify({ format: 'notes-app-backup', version: 1, notes: [value] });
}
const entry = { title: 'Project', content: 'Hello', category: null, tags: [], pinned: false };

describe('Notes backup format', () => {
    test('round trips content, labels and pins without private IDs', () => {
        const text = createBackup([note]);
        expect(text).not.toContain('user_id');
        expect(text).not.toContain('created_at');
        expect(parseBackup(text)).toEqual([{ input: { title: note.title, content: note.content, category: 'Internship', tags: ['MERN'] }, pinned: true }]);
    });
    test('rejects invalid JSON and unsupported formats', () => {
        expect(() => parseBackup('{')).toThrow('Invalid JSON');
        expect(() => parseBackup('{"version":2}')).toThrow('Unsupported');
    });
    test('rejects malformed notes before import', () => {
        expect(() => parseBackup(backup({ ...entry, title: ' ' }))).toThrow('Title');
        expect(() => parseBackup(backup({ ...entry, pinned: 1 }))).toThrow('pin status');
        expect(() => parseBackup(backup({ ...entry, tags: ['one\ntwo'] }))).toThrow('tags');
        expect(() => parseBackup(backup({ ...entry, content: 123 }))).toThrow('content');
    });
    test('rejects excessive request sizes', () => {
        expect(() => parseBackup(backup({ ...entry, content: 'x'.repeat(95001) }))).toThrow('size');
    });
    test('rejects excessive note counts', () => {
        expect(() => parseBackup(JSON.stringify({ format: 'notes-app-backup', version: 1, notes: Array(501).fill(entry) }))).toThrow('500');
    });
    test('sanitizes imported rich text', () => {
        const [result] = parseBackup(backup({ ...entry, content: 'notes-rich-html:v1\n<p onclick="alert(1)">Safe</p><script>alert(1)</script>' }));
        expect(result.input.content).toBe('notes-rich-html:v1\n<p>Safe</p>');
    });
    test('treats null content as empty', () => {
        expect(parseBackup(backup({ ...entry, content: null }))[0].input.content).toBe('');
    });
    test('exports readable text without rich markup', () => {
        expect(noteAsText(note)).toBe('Project\n\nHello\n');
        expect(noteAsText({ ...note, content: 'A\nB' })).toBe('Project\n\nA\nB\n');
    });
});
