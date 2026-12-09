import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import type { ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import { createBackup, parseBackup, noteAsText, downloadText, MAX_BACKUP_BYTES } from '../utils/noteBackup';
import '../styles/backup.css';
import { Link } from 'react-router-dom';

import {
    BookOpen,
    LayoutGrid,
    LogOut,
    UserRound,
    StickyNote,
    RefreshCw,
    Plus,
    SquarePen,
    Trash2,
    Search,
    Pin,
    PinOff,
    Tag,
    Folder
} from 'lucide-react';

import { useAuth } from '../hooks/useAuth';
import { NoteForm } from '../components/NoteForm';
import { NoteOrganizationForm } from '../components/NoteOrganizationForm';
import { collectLabels, labelKey, matchesOrganization } from '../utils/noteOrganization';

import {
    getAllNotes,
    createNote,
    updateNote,
    deleteNote,
    setNotePinned,
    setNoteOrganization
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

import type { Note, NoteInput, NoteOrganization } from '../types';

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

    const importInput = useRef<HTMLInputElement>(null);
    const importLock = useRef(false);
    const [importing, setImporting] = useState(false);
    const [transferMessage, setTransferMessage] = useState('');
    const [transferError, setTransferError] = useState('');
    const [notes, setNotes] = useState<Note[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [refreshCount, setRefreshCount] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortOrder, setSortOrder] = useState<NoteSort>(DEFAULT_NOTE_SORT);

    const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
    const [tagFilter, setTagFilter] = useState<string | null>(null);
    const [organizingNote, setOrganizingNote] = useState<Note | null>(null);
    const categories = useMemo(() => collectLabels(notes.flatMap(note => note.category ? [note.category] : [])), [notes]);
    const tags = useMemo(() => collectLabels(notes.flatMap(note => note.tags ?? [])), [notes]);
    const searchIndex = useMemo(() => buildNoteSearchIndex(notes), [notes]);
    const visibleNotes = useMemo(
        () => filterAndSortNotes(searchIndex, searchQuery, sortOrder)
            .filter(note => matchesOrganization(note, categoryFilter, tagFilter)),
        [searchIndex, searchQuery, sortOrder, categoryFilter, tagFilter]
    );

    const pinnedNotes = visibleNotes.filter((note) => note.is_pinned === 1);
    const otherNotes = visibleNotes.filter((note) => note.is_pinned !== 1);

    const filtersDisabled = loading || Boolean(error);

    function resetFilters(): void {
        setSearchQuery('');
        setSortOrder(DEFAULT_NOTE_SORT);
        setCategoryFilter(null);
        setTagFilter(null);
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
                    setCategoryFilter(current => current && !response.notes.some(
                        note => labelKey(note.category ?? '') === current
                    ) ? null : current);
                    setTagFilter(current => current && !response.notes.some(
                        note => (note.tags ?? []).some(tag => labelKey(tag) === current)
                    ) ? null : current);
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

        if (actionsDisabled) {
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

    async function handleSaveOrganization(organization: NoteOrganization): Promise<void> {
        if (!token || !organizingNote) return;
        try {
            await setNoteOrganization(organizingNote.id, organization, token);
            if (!sessionActive.current) return;
            setOrganizingNote(null);
            refreshNotes();
        } catch (error) {
            if (!sessionActive.current) return;
            if (axios.isAxiosError(error) && error.response?.status === 401) {
                logout();
                return;
            }
            if (error instanceof Error) throw error;
            throw new Error('Unable to save labels.', { cause: error });
        }
    }

    function exportAllNotes(): void {
        setTransferError('');
        setTransferMessage('');
        try {
            downloadText(createBackup(notes), 'notes-backup.json', 'application/json');
            setTransferMessage('Backup download started. Keep your private notes file safe.');
        } catch (error) {
            setTransferError(error instanceof Error ? error.message : 'Unable to export notes.');
        }
    }

    function exportSingleNote(note: Note): void {
        setTransferError('');
        setTransferMessage('');
        try {
            downloadText(noteAsText(note), 'note-' + note.id + '.txt', 'text/plain;charset=utf-8');
            setTransferMessage('Text download started.');
        } catch (error) {
            setTransferError(error instanceof Error ? error.message : 'Unable to export note.');
        }
    }

    async function handleImport(event: ChangeEvent<HTMLInputElement>): Promise<void> {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file || !token || importLock.current || actionsDisabled || error) return;
        importLock.current = true;
        setImporting(true);
        setTransferError('');
        setTransferMessage('');
        let created = 0;
        let completed = 0;
        let started = false;
        try {
            if (file.size > MAX_BACKUP_BYTES) throw new Error('Backup exceeds 10 MB.');
            const entries = parseBackup(await file.text());
            if (!sessionActive.current) return;
            if (entries.length === 0) {
                setTransferMessage('This backup contains no notes.');
                return;
            }
            if (!window.confirm('Import ' + entries.length + ' notes as new copies? Existing notes will not be overwritten. Importing the same file again creates duplicates.')) return;
            started = true;
            for (const entry of entries) {
                if (!sessionActive.current) return;
                const result = await createNote(entry.input, token);
                created += 1;
                if (!sessionActive.current) return;
                if (entry.pinned) await setNotePinned(result.note.id, true, token);
                completed += 1;
            }
            if (sessionActive.current) setTransferMessage('Imported ' + completed + ' notes successfully.');
        } catch (failure) {
            if (!sessionActive.current) return;
            if (axios.isAxiosError(failure) && failure.response?.status === 401) {
                logout();
                return;
            }
            const message = failure instanceof Error && !axios.isAxiosError(failure)
                ? failure.message : getApiErrorMessage(failure);
            setTransferError(started
                ? 'Import stopped: ' + completed + ' fully restored, ' + created + ' creations confirmed. A request may have succeeded before failing. Check your notes before retrying. ' + message
                : message);
        } finally {
            importLock.current = false;
            if (sessionActive.current) {
                setImporting(false);
                if (started) refreshNotes();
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
        importing || loading || showNoteForm || organizingNote !== null || deletingId !== null || pinningId !== null;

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
                        <StickyNote size={21} />
                    </div>

                    <div className="note-card-actions">
                        <button type="button" className="note-edit-button note-organize-button" aria-label={`Organize ${note.title}`}
                            title="Edit category and tags" disabled={actionsDisabled}
                            onClick={() => { setActionError(''); setOrganizingNote(note); }}>
                            <Tag size={15} aria-hidden="true" />
                            <span>Labels</span>
                        </button>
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
                            <SquarePen size={17} />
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
                {(note.category || Boolean(note.tags?.length)) && (
                    <div className="note-labels" aria-label="Note labels">
                        {note.category && <span className="note-category-badge"><Folder size={13} aria-hidden="true" />{note.category}</span>}
                        {(note.tags ?? []).map(tag => <span className="note-tag-badge" key={labelKey(tag)}>#{tag}</span>)}
                    </div>
                )}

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

                <div className="note-date backup-note-footer">
                    <span>{getNoteStatus(note)}</span>
                    <button type="button" className="backup-text-button" disabled={actionsDisabled || Boolean(error)}
                        aria-label={`Export ${note.title} as text`} title="Download text file"
                        onClick={() => exportSingleNote(note)}>
                        <Download size={16} aria-hidden="true" />
                    </button>
                </div>

            </article>
        );
    }

    return (
        <div className="dashboard-layout">

            <aside className="dashboard-sidebar">

                <div className="dashboard-brand">
                    <BookOpen size={28} />
                    <span>Notes App</span>
                </div>

                <div className="sidebar-label">
                    WORKSPACE
                </div>

                <nav aria-label="Workspace navigation">
                    <button type="button" className={`sidebar-item ${categoryFilter === null && tagFilter === null ? 'active' : ''}`}
                        onClick={resetFilters} aria-pressed={categoryFilter === null && tagFilter === null} disabled={filtersDisabled}>
                        <LayoutGrid size={20} /> My Notes
                    </button>
                    <div className="sidebar-label organization-label">CATEGORIES</div>
                    <button type="button" className={`sidebar-item ${categoryFilter === '' ? 'active' : ''}`}
                        aria-pressed={categoryFilter === ''} disabled={filtersDisabled}
                        onClick={() => setCategoryFilter(previous => previous === '' ? null : '')}>
                        <Folder size={17} /> Uncategorized
                    </button>
                    {categories.map(category => (
                        <button key={labelKey(category)} type="button" className={`sidebar-item ${categoryFilter === labelKey(category) ? 'active' : ''}`}
                            aria-label={`Filter category ${category}`} aria-pressed={categoryFilter === labelKey(category)} disabled={filtersDisabled}
                            onClick={() => setCategoryFilter(previous => previous === labelKey(category) ? null : labelKey(category))}>
                            <Folder size={17} /><span>{category}</span>
                        </button>
                    ))}
                    {tags.length > 0 && <div className="sidebar-label organization-label">TAGS</div>}
                    {tags.map(tag => (
                        <button key={labelKey(tag)} type="button" className={`sidebar-item ${tagFilter === labelKey(tag) ? 'active' : ''}`}
                            aria-label={`Filter tag ${tag}`} aria-pressed={tagFilter === labelKey(tag)} disabled={filtersDisabled}
                            onClick={() => setTagFilter(previous => previous === labelKey(tag) ? null : labelKey(tag))}>
                            <Tag size={17} /><span>{tag}</span>
                        </button>
                    ))}
                </nav>

                <div className="sidebar-bottom">
                    <Link to="/profile" className="sidebar-item profile-nav-link">
                        <UserRound size={20} aria-hidden="true" /> My Profile
                    </Link>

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
                        <p>Welcome back, {user?.name}! <span aria-hidden="true">&#128075;</span></p>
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
                        <StickyNote size={26} />
                    </div>

                    <div>
                        <p>Total Notes</p>
                        <h2>
                            {loading || error ? '—' : notes.length}
                        </h2>
                    </div>

                </section>

                <section className="backup-panel" aria-label="Notes backup">
                    <div className="backup-panel-copy">
                        <h2>Backup &amp; restore</h2>
                        <p>Download all notes or import a saved JSON backup.</p>
                    </div>
                    <div className="backup-panel-actions">
                        <button type="button" className="refresh-button" onClick={exportAllNotes}
                            disabled={actionsDisabled || Boolean(error) || notes.length === 0}>
                            <Download size={17} aria-hidden="true" /> Export all
                        </button>
                        <button type="button" className="refresh-button" onClick={() => importInput.current?.click()}
                            disabled={actionsDisabled || Boolean(error)}>
                            <Upload size={17} aria-hidden="true" /> {importing ? 'Importing...' : 'Import notes'}
                        </button>
                        <input type="file" ref={importInput} hidden accept=".json,application/json"
                            aria-label="Import notes backup file" disabled={actionsDisabled || Boolean(error)}
                            onChange={event => void handleImport(event)} />
                    </div>
                    {transferMessage && <p className="backup-message" role="status">{transferMessage}</p>}
                    {transferError && <p className="backup-error" role="alert">{transferError}</p>}
                </section>

                {showNoteForm && (
                    <NoteForm
                        key={editingNote?.id ?? 'new'}
                        note={editingNote ?? undefined}
                        categories={categories}
                        onSave={handleSaveNote}
                        onCancel={closeNoteForm}
                    />
                )}

                {organizingNote && <NoteOrganizationForm key={organizingNote.id} note={organizingNote}
                    categories={categories} onSave={handleSaveOrganization} onCancel={() => setOrganizingNote(null)} />}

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
                                searchQuery === '' && sortOrder === DEFAULT_NOTE_SORT && categoryFilter === null && tagFilter === null
                            )}
                        >
                            Reset filters
                        </button>
                    </div>

                    {(categoryFilter !== null || tagFilter !== null) && (
                        <p className="active-organization-filter">{categoryFilter !== null && `Category: ${categoryFilter || 'Uncategorized'}`}{categoryFilter !== null && tagFilter !== null && ' · '}{tagFilter !== null && `Tag: ${tagFilter}`}</p>
                    )}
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
                                <BookOpen size={38} />
                            </div>

                            <h3>No notes yet</h3>

                            <p>
                                Your personal notes will
                                appear here.
                            </p>

                            {!showNoteForm && !organizingNote && (
                                <button
                                    type="button"
                                    className="primary-note-button"
                                    onClick={openCreateForm}
                                    disabled={actionsDisabled}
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
