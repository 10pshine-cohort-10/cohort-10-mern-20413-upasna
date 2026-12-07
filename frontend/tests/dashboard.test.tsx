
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
    act
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import { DashboardPage } from '../src/pages/DashboardPage';
import { useAuth } from '../src/hooks/useAuth';

import {
    getAllNotes,
    createNote,
    updateNote,
    deleteNote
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
    deleteNote: jest.fn()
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
        logout: mockedLogout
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

        render(<DashboardPage />);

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

        render(<DashboardPage />);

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

        render(<DashboardPage />);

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

        render(<DashboardPage />);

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

        render(<DashboardPage />);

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

        render(<DashboardPage />);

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

        render(<DashboardPage />);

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

        render(<DashboardPage />);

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

        render(<DashboardPage />);

        await waitFor(() => {
            expect(mockedLogout)
                .toHaveBeenCalledTimes(1);
        });
    });

    test('rejects whitespace-only note titles', async () => {

        const user = userEvent.setup();

        render(<DashboardPage />);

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

                const { rerender } = render(<DashboardPage />);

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
                        logout: mockedLogout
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
