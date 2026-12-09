import {
    describe,
    expect,
    test,
    jest,
    beforeEach,
    afterEach
} from '@jest/globals';

import {
    render,
    screen,
    waitFor,
    act,
    within,
    fireEvent
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import { DashboardPage } from '../src/pages/DashboardPage';
import { useAuth } from '../src/hooks/useAuth';

import {
    getAllNotes,
    createNote,
    updateNote,
    deleteNote,
    setNotePinned,
    setNoteOrganization
} from '../src/services/noteService';

import type { Note, NotesResponse } from '../src/types';

// Mock authentication context
jest.mock('../src/hooks/useAuth', () => ({
    useAuth: jest.fn()
}));

// Mock backend notes requests
jest.mock('../src/services/noteService', () => ({
    getAllNotes: jest.fn(),
    createNote: jest.fn(),
    updateNote: jest.fn(),
    deleteNote: jest.fn(),
    setNotePinned: jest.fn(),
    setNoteOrganization: jest.fn()
}));

// Mock API error messages
jest.mock('../src/services/api', () => ({
    getApiErrorMessage: (error: unknown) =>
        error instanceof Error
            ? error.message
            : 'Something went wrong.'
}));

// Simplify the rich text editor for dashboard testing
jest.mock('../src/components/RichTextEditor', () => ({
    RichTextEditor: ({
        initialContent,
        onChange,
        disabled
    }: {
        initialContent: string;
        onChange: (content: string) => void;
        disabled?: boolean;
    }) => (
        <textarea
            aria-label="Note content"
            defaultValue={initialContent}
            onChange={(event) =>
                onChange(event.target.value)
            }
            disabled={disabled}
        />
    )
}));

const mockedAuth = jest.mocked(useAuth);
const mockedGetNotes = jest.mocked(getAllNotes);
const mockedCreate = jest.mocked(createNote);
const mockedUpdate = jest.mocked(updateNote);
const mockedDelete = jest.mocked(deleteNote);
const mockedPin = jest.mocked(setNotePinned);
const mockedOrganization = jest.mocked(setNoteOrganization);

const mockedLogout = jest.fn<() => void>();

const token = 'mock-test-token';

const testUser = {
    id: 1,
    name: 'Test User',
    email: 'test@example.com'
};

const testNote = {
    id: 1,
    user_id: 1,
    title: 'Test Note',
    content: 'This is a test note.',
    is_pinned: 0 as const,
    created_at: '2026-12-06T12:00:00.000Z',
    updated_at: '2026-12-06T12:00:00.000Z'
};

function notesResponse(notes: Note[]): NotesResponse {
    return {
        success: true,
        count: notes.length,
        notes
    };
}

beforeEach(() => {
    jest.resetAllMocks();

    mockedAuth.mockReturnValue({
        user: testUser,
        token,
        isAuthenticated: true,
        login: jest.fn<() => Promise<void>>(),
        logout: mockedLogout, logoutIfCurrent: () => { mockedLogout(); return true; }
    });

    mockedGetNotes.mockResolvedValue(
        notesResponse([testNote])
    );
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('Dashboard and notes functionality', () => {

    test('displays user information and saved notes', async () => {

        render(<DashboardPage />, { wrapper: MemoryRouter });

        expect(
            await screen.findByRole('heading', {
                name: 'Test Note'
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText('Test User')
        ).toBeInTheDocument();

        expect(
            screen.getByText(testUser.email)
        ).toBeInTheDocument();

        expect(
            screen.getByText(testNote.content)
        ).toBeInTheDocument();

        expect(mockedGetNotes)
            .toHaveBeenCalledWith(token);
    });

    test('displays empty state when no notes exist', async () => {

        mockedGetNotes.mockResolvedValue(
            notesResponse([])
        );

        render(<DashboardPage />, { wrapper: MemoryRouter });

        expect(
            await screen.findByRole('heading', {
                name: 'No notes yet'
            })
        ).toBeInTheDocument();
    });

    test('creates a new note successfully', async () => {

        const user = userEvent.setup();

        const newNote = {
            ...testNote,
            id: 2,
            title: 'New Test Note',
            content: 'New note content.'
        };

        mockedGetNotes
            .mockResolvedValueOnce(
                notesResponse([testNote])
            )
            .mockResolvedValue(
                notesResponse([newNote, testNote])
            );

        mockedCreate.mockResolvedValue({
            success: true,
            message: 'Note created successfully!',
            note: newNote
        });

        render(<DashboardPage />, { wrapper: MemoryRouter });

        await screen.findByRole('heading', {
            name: 'Test Note'
        });

        await user.click(
            screen.getByRole('button', {
                name: 'New Note'
            })
        );

        await user.type(
            screen.getByLabelText('Note title'),
            newNote.title
        );

        await user.type(
            screen.getByRole('textbox', {
                name: 'Note content'
            }),
            newNote.content
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Save Note'
            })
        );

        expect(
            await screen.findByRole('heading', {
                name: 'New Test Note'
            })
        ).toBeInTheDocument();

        expect(mockedCreate).toHaveBeenCalledWith(
            {
                title: newNote.title,
                content: newNote.content
            },
            token
        );
    });

    test('updates an existing note successfully', async () => {

        const user = userEvent.setup();

        const updatedNote = {
            ...testNote,
            title: 'Updated Test Note'
        };

        mockedGetNotes
            .mockResolvedValueOnce(
                notesResponse([testNote])
            )
            .mockResolvedValue(
                notesResponse([updatedNote])
            );

        mockedUpdate.mockResolvedValue({
            success: true,
            message: 'Note updated successfully!'
        });

        render(<DashboardPage />, { wrapper: MemoryRouter });

        await screen.findByRole('heading', {
            name: 'Test Note'
        });

        await user.click(
            screen.getByRole('button', {
                name: 'Edit Test Note'
            })
        );

        const titleInput =
            screen.getByLabelText('Note title');

        expect(titleInput).toHaveValue(testNote.title);

        await user.clear(titleInput);

        await user.type(
            titleInput,
            updatedNote.title
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Update Note'
            })
        );

        expect(
            await screen.findByRole('heading', {
                name: 'Updated Test Note'
            })
        ).toBeInTheDocument();

        expect(mockedUpdate).toHaveBeenCalledWith(
            testNote.id,
            {
                title: updatedNote.title,
                content: testNote.content
            },
            token
        );
    });

    test('does not delete a note when confirmation is cancelled', async () => {

        const user = userEvent.setup();

        jest.spyOn(window, 'confirm')
            .mockReturnValue(false);

        render(<DashboardPage />, { wrapper: MemoryRouter });

        await screen.findByRole('heading', {
            name: 'Test Note'
        });

        await user.click(
            screen.getByRole('button', {
                name: 'Delete Test Note'
            })
        );

        expect(mockedDelete)
            .not.toHaveBeenCalled();

        expect(
            screen.getByRole('heading', {
                name: 'Test Note'
            })
        ).toBeInTheDocument();
    });

    test('deletes a note after confirmation', async () => {

        const user = userEvent.setup();

        jest.spyOn(window, 'confirm')
            .mockReturnValue(true);

        mockedGetNotes
            .mockResolvedValueOnce(
                notesResponse([testNote])
            )
            .mockResolvedValue(
                notesResponse([])
            );

        mockedDelete.mockResolvedValue({
            success: true,
            message: 'Note deleted successfully!'
        });

        render(<DashboardPage />, { wrapper: MemoryRouter });

        await screen.findByRole('heading', {
            name: 'Test Note'
        });

        await user.click(
            screen.getByRole('button', {
                name: 'Delete Test Note'
            })
        );

        expect(
            await screen.findByRole('heading', {
                name: 'No notes yet'
            })
        ).toBeInTheDocument();

        expect(mockedDelete).toHaveBeenCalledWith(
            testNote.id,
            token
        );
    });

    test('displays an error when notes cannot be retrieved', async () => {

        mockedGetNotes.mockRejectedValue(
            new Error('Unable to retrieve notes.')
        );

        render(<DashboardPage />, { wrapper: MemoryRouter });

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to retrieve notes.'
        );
    });

    test('displays an error when note creation fails', async () => {

        const user = userEvent.setup();

        mockedCreate.mockRejectedValue(
            new Error('Unable to save note.')
        );

        render(<DashboardPage />, { wrapper: MemoryRouter });

        await screen.findByRole('heading', {
            name: 'Test Note'
        });

        await user.click(
            screen.getByRole('button', {
                name: 'New Note'
            })
        );

        await user.type(
            screen.getByLabelText('Note title'),
            'Failed Note'
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Save Note'
            })
        );

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to save note.'
        );

        expect(
            screen.getByRole('heading', {
                name: 'Create New Note'
            })
        ).toBeInTheDocument();
    });

    test('logs out when the backend rejects authentication', async () => {

        mockedGetNotes.mockRejectedValue({
            isAxiosError: true,
            response: {
                status: 401
            }
        });

        render(<DashboardPage />, { wrapper: MemoryRouter });

        await waitFor(() => {
            expect(mockedLogout)
                .toHaveBeenCalledTimes(1);
        });
    });

    test('rejects whitespace-only note titles', async () => {

        const user = userEvent.setup();

        render(<DashboardPage />, { wrapper: MemoryRouter });

        await screen.findByRole('heading', {
            name: 'Test Note'
        });

        await user.click(
            screen.getByRole('button', {
                name: 'New Note'
            })
        );

        await user.type(
            screen.getByLabelText('Note title'),
            '   '
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Save Note'
            })
        );

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Please enter a note title.'
        );

        expect(mockedCreate)
            .not.toHaveBeenCalled();
    });

});

describe.each(['create', 'update', 'delete'] as const)(
    'Dashboard session safety: %s',
    (operation) => {

        test.each([true, false])(
            'handles delayed 401 correctly (session changed: %s)',
            async (sessionChanged) => {

                const user = userEvent.setup();

                let rejectRequest!: (reason: unknown) => void;

                const pending = new Promise<never>(
                    (_, reject) => {
                        rejectRequest = reject;
                    }
                );

                if (operation === 'create') {
                    mockedCreate.mockReturnValueOnce(pending);
                } else if (operation === 'update') {
                    mockedUpdate.mockReturnValueOnce(pending);
                } else {
                    mockedDelete.mockReturnValueOnce(pending);
                }

                const { rerender } = render(<DashboardPage />, { wrapper: MemoryRouter });

                await screen.findByRole('heading', {
                    name: 'Test Note'
                });

                if (operation === 'create') {
                    await user.click(
                        screen.getByRole('button', {
                            name: 'New Note'
                        })
                    );

                    await user.type(
                        screen.getByLabelText('Note title'),
                        'Pending Note'
                    );

                    await user.click(
                        screen.getByRole('button', {
                            name: 'Save Note'
                        })
                    );

                    expect(mockedCreate).toHaveBeenCalledTimes(1);

                } else if (operation === 'update') {

                    await user.click(
                        screen.getByRole('button', {
                            name: 'Edit Test Note'
                        })
                    );

                    await user.click(
                        screen.getByRole('button', {
                            name: 'Update Note'
                        })
                    );

                    expect(mockedUpdate).toHaveBeenCalledTimes(1);

                } else {

                    jest.spyOn(window, 'confirm')
                        .mockReturnValue(true);

                    await user.click(
                        screen.getByRole('button', {
                            name: 'Delete Test Note'
                        })
                    );

                    expect(mockedDelete).toHaveBeenCalledTimes(1);
                }

                if (sessionChanged) {
                    mockedAuth.mockReturnValue({
                        user: {
                            id: 2,
                            name: 'Second User',
                            email: 'second@example.com'
                        },
                        token: 'second-user-token',
                        isAuthenticated: true,
                        login: jest.fn<() => Promise<void>>(),
                        logout: mockedLogout, logoutIfCurrent: () => { mockedLogout(); return true; }
                    });

                    mockedGetNotes.mockResolvedValue(
                        notesResponse([{
                            ...testNote,
                            id: 2,
                            user_id: 2,
                            title: 'Second User Note'
                        }])
                    );

                    rerender(<DashboardPage />);

                    await screen.findByRole('heading', {
                        name: 'Second User Note'
                    });
                }

                await act(async () => {
                    rejectRequest({
                        isAxiosError: true,
                        response: {
                            status: 401
                        }
                    });

                    await pending.catch(() => undefined);
                });

                if (sessionChanged) {
                    expect(mockedLogout).not.toHaveBeenCalled();

                    expect(
                        screen.getByRole('heading', {
                            name: 'Second User Note'
                        })
                    ).toBeInTheDocument();

                } else {
                    expect(mockedLogout).toHaveBeenCalledTimes(1);
                }
            }
        );
    }
);

describe('Dashboard search and sorting', () => {
    const searchNotes: Note[] = [
        {
            ...testNote,
            id: 10,
            title: 'Zebra',
            content: 'Buy groceries',
            created_at: '2026-12-08T12:00:00.000Z',
            updated_at: '2026-12-10T12:00:00.000Z'
        },
        {
            ...testNote,
            id: 11,
            title: 'Alpha',
            content: 'notes-rich-html:v1\n<p>Weekly <strong>meeting</strong></p><p>Plan &amp; review</p>',
            created_at: '2026-12-06T12:00:00.000Z',
            updated_at: '2026-12-09T12:00:00.000Z'
        },
        {
            ...testNote,
            id: 12,
            title: 'Middle',
            content: null,
            created_at: '2026-12-07T12:00:00.000Z',
            updated_at: '2026-12-11T12:00:00.000Z'
        }
    ];

    function displayedTitles(): (string | null)[] {
        return screen.queryAllByRole('article').map(
            (card) => within(card).getByRole('heading', { level: 3 }).textContent
        );
    }

    async function renderSearchNotes() {
        mockedGetNotes.mockResolvedValue(notesResponse(searchNotes));
        const result = render(<DashboardPage />, { wrapper: MemoryRouter });
        await screen.findByRole('heading', { name: 'Alpha' });
        return result;
    }

    test('searches titles without case sensitivity and ignores surrounding spaces', async () => {
        const user = userEvent.setup();
        await renderSearchNotes();

        await user.type(screen.getByRole('searchbox', { name: 'Search notes' }), '  ZEBRA  ');

        expect(displayedTitles()).toEqual(['Zebra']);
        expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 3 notes');
        expect(mockedGetNotes).toHaveBeenCalledTimes(1);
    });

    test('searches visible rich text across formatting, blocks and HTML entities', async () => {
        const user = userEvent.setup();
        await renderSearchNotes();

        await user.type(screen.getByRole('searchbox', { name: 'Search notes' }), 'meeting plan & review');

        expect(displayedTitles()).toEqual(['Alpha']);
    });

    test('searches plain note content and handles null content', async () => {
        const user = userEvent.setup();
        await renderSearchNotes();

        await user.type(screen.getByRole('searchbox', { name: 'Search notes' }), 'GROCERIES');

        expect(displayedTitles()).toEqual(['Zebra']);
    });

    test('does not match HTML markup and resets filters after no results', async () => {
        const user = userEvent.setup();
        await renderSearchNotes();
        const search = screen.getByRole('searchbox', { name: 'Search notes' });
        const sort = screen.getByRole('combobox', { name: 'Sort by' });

        await user.selectOptions(sort, 'title-asc');
        await user.type(search, 'strong');

        expect(screen.getByRole('heading', { name: 'No matching notes' })).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Showing 0 of 3 notes');
        expect(displayedTitles()).toEqual([]);
        expect(screen.queryByRole('heading', { name: 'No notes yet' })).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Reset filters' }));

        expect(search).toHaveValue('');
        expect(sort).toHaveValue('updated-desc');
        expect(displayedTitles()).toEqual(['Middle', 'Zebra', 'Alpha']);
    });

    test.each([
        ['updated-desc', ['Middle', 'Zebra', 'Alpha']],
        ['updated-asc', ['Alpha', 'Zebra', 'Middle']],
        ['created-desc', ['Zebra', 'Middle', 'Alpha']],
        ['created-asc', ['Alpha', 'Middle', 'Zebra']],
        ['title-asc', ['Alpha', 'Middle', 'Zebra']],
        ['title-desc', ['Zebra', 'Middle', 'Alpha']]
    ] as const)('sorts notes by %s', async (order, expected) => {
        const user = userEvent.setup();
        await renderSearchNotes();

        await user.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), order);

        expect(displayedTitles()).toEqual(expected);
        expect(searchNotes.map((note) => note.title)).toEqual(['Zebra', 'Alpha', 'Middle']);
        expect(mockedGetNotes).toHaveBeenCalledTimes(1);
    });

    test('keeps invalid dates at the end in both date sort directions', async () => {
        const user = userEvent.setup();
        mockedGetNotes.mockResolvedValue(notesResponse([
            { ...searchNotes[2], updated_at: 'invalid' },
            searchNotes[0],
            searchNotes[1]
        ]));
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await screen.findByRole('heading', { name: 'Alpha' });

        expect(displayedTitles()).toEqual(['Zebra', 'Alpha', 'Middle']);
        await user.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), 'updated-asc');
        expect(displayedTitles()).toEqual(['Alpha', 'Zebra', 'Middle']);
    });

    test('retains active filters when notes are refreshed', async () => {
        const user = userEvent.setup();
        await renderSearchNotes();
        const search = screen.getByRole('searchbox', { name: 'Search notes' });
        const sort = screen.getByRole('combobox', { name: 'Sort by' });

        await user.type(search, 'groceries');
        await user.selectOptions(sort, 'title-asc');
        mockedGetNotes.mockResolvedValue(notesResponse([
            ...searchNotes,
            { ...testNote, id: 13, title: 'Another list', content: 'Groceries tomorrow' }
        ]));
        await user.click(screen.getByRole('button', { name: 'Refresh' }));

        await screen.findByRole('heading', { name: 'Another list' });
        expect(displayedTitles()).toEqual(['Another list', 'Zebra']);
        expect(search).toHaveValue('groceries');
        expect(sort).toHaveValue('title-asc');
        expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 4 notes');
    });

    test('resets search and sorting when the authenticated session changes', async () => {
        const user = userEvent.setup();
        const { rerender } = await renderSearchNotes();
        await user.type(screen.getByRole('searchbox', { name: 'Search notes' }), 'Zebra');
        await user.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), 'title-desc');

        mockedAuth.mockReturnValue({
            user: { id: 2, name: 'Second User', email: 'second@example.com' },
            token: 'second-user-token',
            isAuthenticated: true,
            login: jest.fn<() => Promise<void>>(),
            logout: mockedLogout, logoutIfCurrent: () => { mockedLogout(); return true; }
        });
        mockedGetNotes.mockResolvedValue(notesResponse([
            { ...testNote, id: 14, user_id: 2, title: 'Second User Note' }
        ]));
        rerender(<DashboardPage />);
        await screen.findByRole('heading', { name: 'Second User Note' });

        expect(screen.getByRole('searchbox', { name: 'Search notes' })).toHaveValue('');
        expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveValue('updated-desc');
        expect(displayedTitles()).toEqual(['Second User Note']);
    });
});

describe('Persistent note pinning', () => {
    const pinned: Note = { ...testNote, id: 20, title: 'Zebra pinned', is_pinned: 1 };
    const pinnedAlpha: Note = { ...testNote, id: 21, title: 'Alpha pinned', is_pinned: 1 };
    const plain: Note = { ...testNote, id: 22, title: 'Aardvark ordinary', is_pinned: 0 };
    const pinSuccess = { success: true as const, message: 'Note pin status changed successfully!' };

    test('places pinned notes first and sorts within each group', async () => {
        const user = userEvent.setup();
        mockedGetNotes.mockResolvedValue(notesResponse([plain, pinned, pinnedAlpha]));
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await screen.findByRole('heading', { name: pinned.title });
        await user.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), 'title-asc');
        expect(screen.getAllByRole('article').map(card => within(card).getByRole('heading').textContent))
            .toEqual([pinnedAlpha.title, pinned.title, plain.title]);
        expect(within(screen.getByRole('region', { name: 'Pinned notes' })).getAllByRole('article')).toHaveLength(2);
        expect(within(screen.getByRole('region', { name: 'Other notes' })).getAllByRole('article')).toHaveLength(1);
    });

    test('searches across groups without showing empty pinned sections', async () => {
        const user = userEvent.setup();
        mockedGetNotes.mockResolvedValue(notesResponse([plain, pinned]));
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await screen.findByRole('heading', { name: pinned.title });
        const search = screen.getByRole('searchbox', { name: 'Search notes' });
        await user.type(search, 'ordinary');
        expect(screen.queryByRole('region', { name: 'Pinned notes' })).not.toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 2 notes');
        expect(screen.getByRole('heading', { name: plain.title })).toBeInTheDocument();
    });

    test.each([true, false])('persists requested pin status %s and reloads notes', async (value) => {
        const user = userEvent.setup();
        const note: Note = { ...plain, is_pinned: value ? 0 : 1 };
        mockedGetNotes.mockResolvedValueOnce(notesResponse([note]))
            .mockResolvedValue(notesResponse([{ ...note, is_pinned: value ? 1 : 0 }]));
        mockedPin.mockResolvedValue(pinSuccess);
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await screen.findByRole('heading', { name: note.title });
        await user.click(screen.getByRole('button', { name: `${value ? 'Pin' : 'Unpin'} ${note.title}` }));
        expect(mockedPin).toHaveBeenCalledWith(note.id, value, token);
        await screen.findByRole('button', { name: `${value ? 'Unpin' : 'Pin'} ${note.title}` });
        expect(mockedGetNotes).toHaveBeenCalledTimes(2);
        expect(Boolean(screen.queryByRole('region', { name: 'Pinned notes' }))).toBe(value);
    });

    test('keeps existing pin status and reports a failed request', async () => {
        const user = userEvent.setup();
        mockedGetNotes.mockResolvedValue(notesResponse([plain]));
        mockedPin.mockRejectedValue(new Error('Unable to pin note.'));
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await user.click(await screen.findByRole('button', { name: `Pin ${plain.title}` }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Unable to pin note.');
        expect(screen.getByRole('button', { name: `Pin ${plain.title}` })).toBeEnabled();
        expect(mockedGetNotes).toHaveBeenCalledTimes(1);
    });

    test('disables note actions while a pin request is pending', async () => {
        const user = userEvent.setup();
        let resolvePin!: (value: typeof pinSuccess) => void;
        const pending = new Promise<typeof pinSuccess>(resolve => { resolvePin = resolve; });
        mockedGetNotes.mockResolvedValue(notesResponse([plain]));
        mockedPin.mockReturnValue(pending);
        render(<DashboardPage />, { wrapper: MemoryRouter });
        const button = await screen.findByRole('button', { name: `Pin ${plain.title}` });
        await user.click(button);
        expect(button).toBeDisabled();
        expect(screen.getByRole('button', { name: `Edit ${plain.title}` })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
        expect(mockedPin).toHaveBeenCalledTimes(1);
        await act(async () => { resolvePin(pinSuccess); await pending; });
        await waitFor(() => expect(mockedGetNotes).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.getByRole('button', { name: `Pin ${plain.title}` })).toBeEnabled());
    });

    test.each([true, false])('handles pin authentication failure safely (session changed: %s)', async (changed) => {
        const user = userEvent.setup();
        let rejectPin!: (reason: unknown) => void;
        const pending = new Promise<never>((_, reject) => { rejectPin = reject; });
        mockedGetNotes.mockResolvedValue(notesResponse([plain]));
        mockedPin.mockReturnValue(pending);
        const { rerender } = render(<DashboardPage />, { wrapper: MemoryRouter });
        await user.click(await screen.findByRole('button', { name: `Pin ${plain.title}` }));
        if (changed) {
            mockedAuth.mockReturnValue({
                user: { id: 2, name: 'Second User', email: 'second@example.com' },
                token: 'second-token', isAuthenticated: true,
                login: jest.fn<() => Promise<void>>(), logout: mockedLogout, logoutIfCurrent: () => { mockedLogout(); return true; }
            });
            mockedGetNotes.mockResolvedValue(notesResponse([{ ...plain, id: 30, user_id: 2, title: 'Second User Note' }]));
            rerender(<DashboardPage />);
            await screen.findByRole('heading', { name: 'Second User Note' });
        }
        await act(async () => {
            rejectPin({ isAxiosError: true, response: { status: 401 } });
            await pending.catch(() => undefined);
        });
        expect(mockedLogout).toHaveBeenCalledTimes(changed ? 0 : 1);
        if (changed) {
            expect(screen.getByRole('heading', { name: 'Second User Note' })).toBeInTheDocument();
        }
    });
});


describe('Note organization', () => {
    const organized: Note = { ...testNote, category: 'University', tags: ['FYP', 'Research'], is_pinned: 1 };
    const other: Note = { ...testNote, id: 2, title: 'Other test', category: null, tags: ['Research'] };
    test('filters by category and tag together, then resets', async () => {
        const user = userEvent.setup();
        mockedGetNotes.mockResolvedValue(notesResponse([organized, other]));
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await user.click(await screen.findByRole('button', { name: 'Filter category University' }));
        expect(screen.getByRole('heading', { name: organized.title })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: other.title })).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Filter tag Research' }));
        expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 2 notes');
        await user.click(screen.getByRole('button', { name: 'Reset filters' }));
        expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 2 notes');
        await user.click(screen.getByRole('button', { name: 'Uncategorized' }));
        expect(screen.getByRole('heading', { name: other.title })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: organized.title })).not.toBeInTheDocument();
    });
    test('creates a note with normalized category and tags', async () => {
        const user = userEvent.setup();
        mockedCreate.mockResolvedValue({ success: true, message: 'Created', note: { ...testNote, category: 'Work', tags: ['Task'] } });
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await screen.findByRole('heading', { name: testNote.title });
        await user.click(screen.getByRole('button', { name: 'New Note' }));
        await user.type(screen.getByLabelText('Note title'), 'New organized note');
        await user.type(screen.getByLabelText('Category (optional)'), ' Work ');
        await user.type(screen.getByLabelText('Tags (optional, one per line)'), 'Task{enter}task');
        await user.click(screen.getByRole('button', { name: 'Save Note' }));
        expect(mockedCreate).toHaveBeenCalledWith({ title: 'New organized note', content: '', category: 'Work', tags: ['Task'] }, token);
    });
    test('edits and clears existing labels and stale filters independently of content', async () => {
        const user = userEvent.setup();
        mockedGetNotes.mockResolvedValueOnce(notesResponse([organized]))
            .mockResolvedValue(notesResponse([{ ...organized, category: null, tags: [] }]));
        mockedOrganization.mockResolvedValue({ success: true, message: 'Labels saved' });
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await user.click(await screen.findByRole('button', { name: 'Filter category University' }));
        await user.click(screen.getByRole('button', { name: 'Filter tag FYP' }));
        await user.click(screen.getByRole('button', { name: `Organize ${organized.title}` }));
        const category = screen.getByLabelText('Category (optional)');
        const tags = screen.getByLabelText('Tags (optional, one per line)');
        expect(category).toHaveValue('University');
        expect(tags).toHaveValue('FYP\nResearch');
        await user.clear(category);
        await user.clear(tags);
        await user.click(screen.getByRole('button', { name: 'Save labels' }));
        expect(mockedOrganization).toHaveBeenCalledWith(organized.id, { category: null, tags: [] }, token);
        expect(mockedUpdate).not.toHaveBeenCalled();
        await waitFor(() => expect(screen.queryByRole('button', { name: 'Filter category University' })).not.toBeInTheDocument());
        expect(screen.getByRole('button', { name: `Unpin ${organized.title}` })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'My Notes' })).toHaveAttribute('aria-pressed', 'true');
    });
    test('preserves labels when an organization request fails', async () => {
        const user = userEvent.setup();
        mockedGetNotes.mockResolvedValue(notesResponse([organized]));
        mockedOrganization.mockRejectedValue(new Error('Label update failed.'));
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await user.click(await screen.findByRole('button', { name: `Organize ${organized.title}` }));
        await user.click(screen.getByRole('button', { name: 'Save labels' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Label update failed.');
        expect(screen.getByRole('button', { name: 'Filter category University' })).toBeInTheDocument();
    });
});

describe('Notes backup and restore', () => {
    const entry = { title: 'Restored', content: 'Backup text', category: 'Work', tags: ['Task'], pinned: true };
    const backupText = JSON.stringify({ format: 'notes-app-backup', version: 1, notes: [entry] });
    function chooseBackup(text: string) {
        const file = new File([text], 'backup.json', { type: 'application/json' });
        Object.defineProperty(file, 'text', { value: async () => text });
        fireEvent.change(screen.getByLabelText('Import notes backup file'), { target: { files: [file] } });
    }
    test('restores a note with its labels and pin using the current token', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        const restored = { ...testNote, id: 22, title: entry.title, content: entry.content, category: entry.category, tags: entry.tags, is_pinned: 1 as const };
        mockedCreate.mockResolvedValue({ success: true, message: 'Created', note: restored });
        mockedPin.mockResolvedValue({ success: true, message: 'Pinned' });
        mockedGetNotes.mockResolvedValueOnce(notesResponse([testNote])).mockResolvedValue(notesResponse([testNote, restored]));
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await screen.findByRole('heading', { name: testNote.title });
        chooseBackup(backupText);
        expect(await screen.findByText('Imported 1 notes successfully.')).toBeInTheDocument();
        expect(mockedCreate).toHaveBeenCalledWith({ title: entry.title, content: entry.content, category: entry.category, tags: entry.tags }, token);
        expect(mockedPin).toHaveBeenCalledWith(22, true, token);
        expect(await screen.findByRole('heading', { name: 'Restored' })).toBeInTheDocument();
    });
    test('rejects invalid backup without creating notes', async () => {
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await screen.findByRole('heading', { name: testNote.title });
        chooseBackup('not json');
        expect(await screen.findByText('Invalid JSON backup.')).toBeInTheDocument();
        expect(mockedCreate).not.toHaveBeenCalled();
    });
    test('reports a partial restore when pinning fails', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        mockedCreate.mockResolvedValue({ success: true, message: 'Created', note: { ...testNote, id: 22 } });
        mockedPin.mockRejectedValue(new Error('Pin failed'));
        render(<DashboardPage />, { wrapper: MemoryRouter });
        await screen.findByRole('heading', { name: testNote.title });
        chooseBackup(backupText);
        expect(await screen.findByText(/Import stopped: 0 fully restored, 1 creations confirmed/)).toBeInTheDocument();
        await waitFor(() => expect(mockedGetNotes).toHaveBeenCalledTimes(2));
    });
});
