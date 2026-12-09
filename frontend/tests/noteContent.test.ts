
import { describe, expect, test } from '@jest/globals';

import {
    sanitizeHtml,
    getNoteHtml,
    encodeNoteHtml
} from '../src/utils/noteContent';

describe('Note content utilities', () => {

    test('converts plain text into HTML', () => {
        expect(getNoteHtml('Hello World'))
            .toBe('<p>Hello World</p>');
    });

    test('handles empty note content', () => {
        expect(getNoteHtml(null))
            .toBe('<p></p>');
    });

    test('preserves line breaks', () => {
        expect(getNoteHtml('First\nSecond'))
            .toBe('<p>First<br>Second</p>');
    });

    test('escapes unsafe plain-text HTML', () => {
        expect(getNoteHtml('<script>alert(1)</script>'))
            .toBe(
                '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'
            );
    });

    test('preserves supported rich text formatting', () => {
        const html = '<p><strong>Important</strong></p>';

        expect(sanitizeHtml(html)).toBe(html);
    });

    test('removes unsafe script elements', () => {
        const html = '<p>Hello</p><script>alert(1)</script>';

        expect(sanitizeHtml(html))
            .toBe('<p>Hello</p>');
    });

    test('removes unsafe event attributes', () => {
        const html = '<p onclick="alert(1)">Hello</p>';

        expect(sanitizeHtml(html))
            .toBe('<p>Hello</p>');
    });

    test('preserves encoded rich text content', () => {
        const html = '<p><em>My Note</em></p>';

        const encoded = encodeNoteHtml(html);

        expect(getNoteHtml(encoded)).toBe(html);
    });

});
