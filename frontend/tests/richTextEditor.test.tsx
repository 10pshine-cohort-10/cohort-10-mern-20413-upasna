
import {
    describe,
    expect,
    test,
    jest,
    beforeAll
} from '@jest/globals';

import {
    render,
    screen,
    fireEvent,
    waitFor
} from '@testing-library/react';

import {
    RichTextEditor
} from '../src/components/RichTextEditor';

import {
    encodeNoteHtml,
    getNoteHtml
} from '../src/utils/noteContent';

beforeAll(() => {
    if (!Range.prototype.getBoundingClientRect) {
        Object.defineProperty(
            Range.prototype,
            'getBoundingClientRect',
            {
                configurable: true,
                value: () => new DOMRect()
            }
        );
    }

    if (!Range.prototype.getClientRects) {
        Object.defineProperty(
            Range.prototype,
            'getClientRects',
            {
                configurable: true,
                value: () => Object.assign([], {
                    item: () => null
                })
            }
        );
    }
});

describe('Rich text editor', () => {

    test('loads existing plain-text notes', async () => {

        render(
            <RichTextEditor
                initialContent="My existing note"
                onChange={jest.fn()}
            />
        );

        const editor = await screen.findByRole(
            'textbox',
            { name: 'Note content' }
        );

        expect(editor).toHaveTextContent(
            'My existing note'
        );
    });

    test('preserves existing rich text formatting', async () => {

        const content = encodeNoteHtml(
            '<p><strong>Important</strong> ' +
            '<em>Reminder</em></p>'
        );

        render(
            <RichTextEditor
                initialContent={content}
                onChange={jest.fn()}
            />
        );

        const editor = await screen.findByRole(
            'textbox',
            { name: 'Note content' }
        );

        expect(
            editor.querySelector('strong')
        ).toHaveTextContent('Important');

        expect(
            editor.querySelector('em')
        ).toHaveTextContent('Reminder');
    });

    test('removes unsafe HTML from stored notes', async () => {

        const content =
            'notes-rich-html:v1\n' +
            '<p onclick="alert(1)">Safe text</p>' +
            '<script>alert(1)</script>';

        render(
            <RichTextEditor
                initialContent={content}
                onChange={jest.fn()}
            />
        );

        const editor = await screen.findByRole(
            'textbox',
            { name: 'Note content' }
        );

        expect(editor).toHaveTextContent('Safe text');

        expect(
            editor.querySelector('script')
        ).toBeNull();

        expect(
            editor.querySelector('[onclick]')
        ).toBeNull();
    });

    test('disables editing and formatting controls', async () => {

        render(
            <RichTextEditor
                initialContent="Read-only note"
                onChange={jest.fn()}
                disabled={true}
            />
        );

        const editor = await screen.findByRole(
            'textbox',
            { name: 'Note content' }
        );

        expect(editor).toHaveAttribute(
            'contenteditable',
            'false'
        );

        expect(
            screen.getByRole('button', {
                name: 'Bold',
                exact: true
            })
        ).toBeDisabled();

        expect(
            screen.getByRole('button', {
                name: 'Italic',
                exact: true
            })
        ).toBeDisabled();
    });

    const formattingCases = [
        ['Heading 1', 'h1'],
        ['Heading 2', 'h2'],
        ['Bullet list', 'ul'],
        ['Numbered list', 'ol'],
        ['Blockquote', 'blockquote']
    ];

    test.each(formattingCases)(
        'applies %s formatting and reports updated content',
        async (label, tag) => {

            const onChange =
                jest.fn<(content: string) => void>();

            render(
                <RichTextEditor
                    initialContent="Format this note"
                    onChange={onChange}
                />
            );

            const editor = await screen.findByRole(
                'textbox',
                { name: 'Note content' }
            );

            fireEvent.click(
                screen.getByRole('button', {
                    name: label,
                    exact: true
                })
            );

            await waitFor(() => {
                expect(
                    editor.querySelector(tag)
                ).toHaveTextContent(
                    'Format this note'
                );
            });

            expect(onChange).toHaveBeenCalled();

            const savedContent =
                onChange.mock.lastCall?.[0] ?? '';

            expect(
                getNoteHtml(savedContent)
            ).toContain(`<${tag}>`);
        }
    );

    test('supports undo and redo operations', async () => {

        render(
            <RichTextEditor
                initialContent="My project notes"
                onChange={jest.fn()}
            />
        );

        const editor = await screen.findByRole(
            'textbox',
            { name: 'Note content' }
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Heading 1'
            })
        );

        await waitFor(() => {
            expect(
                editor.querySelector('h1')
            ).not.toBeNull();
        });

        const undoButton = screen.getByRole(
            'button',
            { name: 'Undo', exact: true }
        );

        await waitFor(() => {
            expect(undoButton).toBeEnabled();
        });

        fireEvent.click(undoButton);

        await waitFor(() => {
            expect(
                editor.querySelector('h1')
            ).toBeNull();
        });

        const redoButton = screen.getByRole(
            'button',
            { name: 'Redo', exact: true }
        );

        await waitFor(() => {
            expect(redoButton).toBeEnabled();
        });

        fireEvent.click(redoButton);

        await waitFor(() => {
            expect(
                editor.querySelector('h1')
            ).toHaveTextContent(
                'My project notes'
            );
        });
    });

});

test('preserves repeated spaces in existing notes', async () => {
    const onChange = jest.fn<(content: string) => void>();

    render(
        <RichTextEditor
            initialContent="a  b"
            onChange={onChange}
        />
    );

    const editor = await screen.findByRole('textbox', {
        name: 'Note content'
    });

    expect(editor.textContent).toBe('a  b');

    fireEvent.click(
        screen.getByRole('button', {
            name: 'Heading 1',
            exact: true
        })
    );

    await waitFor(() => {
        expect(editor.querySelector('h1')).not.toBeNull();
    });

    expect(editor.textContent).toBe('a  b');
    expect(onChange).toHaveBeenCalled();

    const savedContent = onChange.mock.lastCall?.[0] ?? '';

    expect(getNoteHtml(savedContent)).toContain('a  b');
});
