import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';

import {
    NotebookPen,
    LayoutGrid,
    LogOut,
    UserRound,
    FileText,
    RefreshCw,
    Plus,
    Pencil,
    Trash2,
    Search,
    Pin,
    PinOff
} from 'lucide-react';

import { useAuth } from '../hooks/useAuth';
import { NoteForm } from '../components/NoteForm';

import {
    getAllNotes,
    createNote,
    updateNote,
    deleteNote,
    setNotePinned
} from '../services/noteService';

import { getApiErrorMessage } from '../services/api';
import { getNoteHtml } from '../utils/noteContent';
import {
    buildNoteSearchIndex,
    filterAndSortNotes,
    NOTE_SORT_OPTIONS,
    DEFAULT_NOTE_SORT
} from '../utils/noteFilters';
import type { NoteSort } from '../utils/noteFilters';

import type { Note, NoteInput } from '../types';

import '../styles/dashboard.css';

export function DashboardPage() {
    const { user, token } = useAuth();

    return (
        <DashboardSession
            key={JSON.stringify([user?.id, token])}
        />
    );
}

function DashboardSession() {
    const { user, token, logout } = useAuth();

    const sessionActive = useRef(false);

    useLayoutEffect(() => {
        sessionActive.current = true;

        return () => {
            sessionActive.current = false;
        };
    }, []);

    const [notes, setNotes] = useState<Note[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [refreshCount, setRefreshCount] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortOrder, setSortOrder] = useState<NoteSort>(DEFAULT_NOTE_SORT);

    const searchIndex = useMemo(() => buildNoteSearchIndex(notes), [notes]);
    const visibleNotes = useMemo(
        () => filterAndSortNotes(searchIndex, searchQuery, sortOrder),
        [searchIndex, searchQuery, sortOrder]
    );

    const pinnedNotes = visibleNotes.filter((note) => note.is_pinned === 1);
    const otherNotes = visibleNotes.filter((note) => note.is_pinned !== 1);

    const filtersDisabled = loading || Boolean(error);

    function resetFilters(): void {
        setSearchQuery('');
        setSortOrder(DEFAULT_NOTE_SORT);
    }

    const [showNoteForm, setShowNoteForm] = useState(false);

    const [editingNote, setEditingNote] =
        useState<Note | null>(null);

    const [deletingId, setDeletingId] =
        useState<number | null>(null);

    const [pinningId, setPinningId] = useState<number | null>(null);

    useEffect(() => {
        let active = true;

        async function loadNotes(): Promise<void> {
            if (!token) {
                return;
            }

            try {
                const response = await getAllNotes(token);

                if (active && sessionActive.current) {
                    setNotes(response.notes);
                    setError('');
                }

            } catch (error) {
                if (!active || !sessionActive.current) {
                    return;
                }

                if (
                    axios.isAxiosError(error) &&
                    error.response?.status === 401
                ) {
                    logout();
                    return;
                }

                setError(getApiErrorMessage(error));

            } finally {
                if (active && sessionActive.current) {
                    setLoading(false);
                }
            }
        }

        void loadNotes();

        return () => {
            active = false;
        };

    }, [token, logout, refreshCount]);

    function refreshNotes(): void {
        setLoading(true);
        setError('');
        setActionError('');
        setRefreshCount((count) => count + 1);
    }

    function openCreateForm(): void {
        setEditingNote(null);
        setActionError('');
        setShowNoteForm(true);
    }

    function openEditForm(note: Note): void {
        setEditingNote(note);
        setActionError('');
        setShowNoteForm(true);
    }

    function closeNoteForm(): void {
        setShowNoteForm(false);
        setEditingNote(null);
    }

    async function handleSaveNote(
        input: NoteInput
    ): Promise<void> {

        if (!token) {
            logout();
            return;
        }

        try {
            if (editingNote) {
                await updateNote(
                    editingNote.id,
                    input,
                    token
                );
            } else {
                await createNote(input, token);
            }

            if (!sessionActive.current) {
                return;
            }

            closeNoteForm();
            refreshNotes();

        } catch (error) {
            if (!sessionActive.current) {
                return;
            }

            if (
                axios.isAxiosError(error) &&
                error.response?.status === 401
            ) {
                logout();
                return;
            }

            if (error instanceof Error) {
                throw error;
            }

            throw new Error('Unable to save note.', {
                cause: error
            });
        }
    }

    async function handleDeleteNote(
        note: Note
    ): Promise<void> {

        if (deletingId !== null || pinningId !== null || showNoteForm) {
            return;
        }

        if (!token) {
            logout();
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to delete "${note.title}"? ` +
            'This action cannot be undone.'
        );

        if (!confirmed) {
            return;
        }

        setDeletingId(note.id);
        setActionError('');

        try {
            await deleteNote(note.id, token);

            if (!sessionActive.current) {
                return;
            }

            refreshNotes();

        } catch (error) {
            if (!sessionActive.current) {
                return;
            }

            if (
                axios.isAxiosError(error) &&
                error.response?.status === 401
            ) {
                logout();
                return;
            }

            setActionError(getApiErrorMessage(error));

        } finally {
            if (sessionActive.current) {
                setDeletingId(null);
            }
        }
    }

    async function handleTogglePin(note: Note): Promise<void> {
        if (actionsDisabled) {
            return;
        }

        if (!token) {
            logout();
            return;
        }

        setPinningId(note.id);
        setActionError('');

        try {
            await setNotePinned(note.id, note.is_pinned !== 1, token);

            if (!sessionActive.current) {
                return;
            }

            // Re-fetch the server state rather than assume persistence succeeded.
            refreshNotes();
        } catch (error) {
            if (!sessionActive.current) {
                return;
            }

            if (axios.isAxiosError(error) && error.response?.status === 401) {
                logout();
                return;
            }

            setActionError(getApiErrorMessage(error));
        } finally {
            if (sessionActive.current) {
                setPinningId(null);
            }
        }
    }

    function formatDate(date: string): string {
        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return 'Date unavailable';
        }

        return parsedDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    const actionsDisabled =
        loading || showNoteForm || deletingId !== null || pinningId !== null;

    function getNoteStatus(note: Note): string {
        if (deletingId === note.id) {
            return 'Deleting...';
        }
        if (pinningId === note.id) {
            return 'Updating pin...';
        }
        return `Updated ${formatDate(note.updated_at)}`;
    }

    function renderNoteCard(note: Note) {
        return (
            <article
                className={note.is_pinned === 1 ? 'note-card note-card-pinned' : 'note-card'}
                key={note.id}
            >

                <div className="note-card-header">

                    <div className="note-card-icon">
                        <FileText size={21} />
                    </div>

                    <div className="note-card-actions">
                        <button
                            type="button"
                            className="note-pin-button"
                            aria-label={`${note.is_pinned === 1 ? 'Unpin' : 'Pin'} ${note.title}`}
                            title={note.is_pinned === 1 ? 'Unpin note' : 'Pin note'}
                            onClick={() => void handleTogglePin(note)}
                            disabled={actionsDisabled}
                        >
                            {note.is_pinned === 1 ? <PinOff size={17} /> : <Pin size={17} />}
                        </button>

                        <button
                            type="button"
                            className="note-edit-button"
                            aria-label={`Edit ${note.title}`}
                            title="Edit note"
                            onClick={() =>
                                openEditForm(note)
                            }
                            disabled={actionsDisabled}
                        >
                            <Pencil size={17} />
                        </button>

                        <button
                            type="button"
                            className="note-delete-button"
                            aria-label={`Delete ${note.title}`}
                            title="Delete note"
                            onClick={() =>
                                void handleDeleteNote(note)
                            }
                            disabled={actionsDisabled}
                        >
                            <Trash2 size={17} />
                        </button>

                    </div>

                </div>

                <h3>{note.title}</h3>

                {/* Content is sanitized before rendering */}
                <div
                    className="note-preview formatted-note"
                    dangerouslySetInnerHTML={{
                        __html: getNoteHtml(
                            note.content ||
                            'No content yet.'
                        )
                    }}
                />

                <div className="note-date">
                    {getNoteStatus(note)}
                </div>

            </article>
        );
    }

    return (
        <div className="dashboard-layout">

            <aside className="dashboard-sidebar">

                <div className="dashboard-brand">
                    <NotebookPen size={28} />
                    <span>Notes App</span>
                </div>

                <div className="sidebar-label">
                    WORKSPACE
                </div>

                <nav aria-label="Workspace navigation">
                    <div className="sidebar-item active">
                        <LayoutGrid size={20} />
                        <span>My Notes</span>
                    </div>
                </nav>

                <div className="sidebar-bottom">

                    <div className="user-profile">

                        <div className="user-avatar">
                            <UserRound size={22} />
                        </div>

                        <div className="user-details">
                            <strong>{user?.name}</strong>
                            <small>{user?.email}</small>
                        </div>

                    </div>

                    <button
                        type="button"
                        className="logout-button"
                        onClick={logout}
                    >
                        <LogOut size={19} />
                        Logout
                    </button>

                </div>

            </aside>

            <main className="dashboard-main">

                <header className="dashboard-header">

                    <div>
                        <h1>My Notes</h1>
                        <p>Welcome back, {user?.name}!</p>
                    </div>

                    <div className="dashboard-header-actions">

                        <button
                            type="button"
                            className="refresh-button"
                            onClick={refreshNotes}
                            disabled={actionsDisabled}
                        >
                            <RefreshCw size={18} />
                            Refresh
                        </button>

                        <button
                            type="button"
                            className="primary-note-button"
                            onClick={openCreateForm}
                            disabled={actionsDisabled}
                        >
                            <Plus size={20} />
                            New Note
                        </button>

                    </div>

                </header>

                <section className="dashboard-summary">

                    <div className="summary-icon">
                        <FileText size={26} />
                    </div>

                    <div>
                        <p>Total Notes</p>
                        <h2>
                            {loading || error ? '—' : notes.length}
                        </h2>
                    </div>

                </section>

                {showNoteForm && (
                    <NoteForm
                        key={editingNote?.id ?? 'new'}
                        note={editingNote ?? undefined}
                        onSave={handleSaveNote}
                        onCancel={closeNoteForm}
                    />
                )}

                <section
                    className="notes-section"
                    aria-busy={loading}
                >
                    <h2>All Notes</h2>

                    <div className="notes-filter-bar">
                        <label className="notes-filter-field">
                            <span>Search notes</span>
                            <span className="notes-search-input">
                                <Search size={18} aria-hidden="true" />
                                <input
                                    type="search"
                                    placeholder="Search title or content"
                                    value={searchQuery}
                                    onChange={(event) => setSearchQuery(event.target.value)}
                                    disabled={filtersDisabled}
                                />
                            </span>
                        </label>

                        <label className="notes-filter-field notes-sort-field">
                            <span>Sort by</span>
                            <select
                                value={sortOrder}
                                onChange={(event) => {
                                    const option = NOTE_SORT_OPTIONS.find(
                                        (item) => item.value === event.target.value
                                    );
                                    if (option) {
                                        setSortOrder(option.value);
                                    }
                                }}
                                disabled={filtersDisabled}
                            >
                                {NOTE_SORT_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <button
                            type="button"
                            className="reset-note-filters"
                            onClick={resetFilters}
                            disabled={filtersDisabled || (
                                searchQuery === '' && sortOrder === DEFAULT_NOTE_SORT
                            )}
                        >
                            Reset filters
                        </button>
                    </div>

                    {!loading && !error && (
                        <p className="notes-result-count" role="status">
                            Showing {visibleNotes.length} of {notes.length} notes
                        </p>
                    )}

                    {actionError && (
                        <div
                            className="dashboard-error note-action-error"
                            role="alert"
                        >
                            {actionError}
                        </div>
                    )}

                    {loading ? (
                        <div
                            className="dashboard-message"
                            role="status"
                        >
                            Loading your notes...
                        </div>
                    ) : error ? (
                        <div
                            className="dashboard-error"
                            role="alert"
                        >
                            {error}
                        </div>
                    ) : notes.length === 0 ? (
                        <div className="empty-notes">

                            <div className="empty-icon">
                                <NotebookPen size={38} />
                            </div>

                            <h3>No notes yet</h3>

                            <p>
                                Your personal notes will
                                appear here.
                            </p>

                            {!showNoteForm && (
                                <button
                                    type="button"
                                    className="primary-note-button"
                                    onClick={openCreateForm}
                                    disabled={deletingId !== null}
                                >
                                    <Plus size={18} />
                                    Create your first note
                                </button>
                            )}

                        </div>
                    ) : visibleNotes.length === 0 ? (
                        <div className="empty-notes">
                            <div className="empty-icon">
                                <Search size={38} aria-hidden="true" />
                            </div>
                            <h3>No matching notes</h3>
                            <p>Try another search or reset your filters.</p>
                        </div>
                    ) : (
                        <div className="notes-groups">
                            {pinnedNotes.length > 0 && (
                                <section aria-label="Pinned notes" className="note-group">
                                    <h3 className="note-group-title"><Pin size={16} aria-hidden="true" /> Pinned Notes</h3>
                                    <div className="notes-grid">{pinnedNotes.map(renderNoteCard)}</div>
                                </section>
                            )}
                            {otherNotes.length > 0 && (
                                <section aria-label="Other notes" className="note-group">
                                    {pinnedNotes.length > 0 && <h3 className="note-group-title">Other Notes</h3>}
                                    <div className="notes-grid">{otherNotes.map(renderNoteCard)}</div>
                                </section>
                            )}
                        </div>
                    )}

                </section>

            </main>

        </div>
    );
}
