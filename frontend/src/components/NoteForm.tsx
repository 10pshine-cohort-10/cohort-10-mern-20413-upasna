import { useState } from 'react';
import type { FormEvent } from 'react';

import { Save, X } from 'lucide-react';

import { RichTextEditor } from './RichTextEditor';
import { OrganizationFields } from './OrganizationFields';
import { normalizeOrganization } from '../utils/noteOrganization';
import { getApiErrorMessage } from '../services/api';

import type { Note, NoteInput } from '../types';

import '../styles/note-form.css';

interface NoteFormProps {
    note?: Note;
    categories?: string[];
    onSave: (input: NoteInput) => Promise<void>;
    onCancel: () => void;
}

export function NoteForm({
    note,
    categories = [],
    onSave,
    onCancel
}: NoteFormProps) {

    const [title, setTitle] = useState(note?.title ?? '');
    const [content, setContent] = useState(note?.content ?? '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [category, setCategory] = useState('');
    const [tags, setTags] = useState('');

    const isEditing = note !== undefined;

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();

        if (saving) {
            return;
        }

        setError('');

        const cleanTitle = title.trim();

        if (!cleanTitle) {
            setError('Please enter a note title.');
            return;
        }

        if (Array.from(cleanTitle).length > 255) {
            setError('Title must not exceed 255 characters.');
            return;
        }

        const input: NoteInput = {
            title: cleanTitle,
            content
        };

        if (!isEditing) {
            try {
                const labels = normalizeOrganization(category, tags);
                if (labels.category !== null || labels.tags.length > 0) Object.assign(input, labels);
            } catch (error) {
                setError(error instanceof Error ? error.message : 'Invalid note labels.');
                return;
            }
        }

        const requestSize = new TextEncoder()
            .encode(JSON.stringify(input)).length;

        if (requestSize > 95000) {
            setError(
                'This note is too large. Please shorten its content.'
            );
            return;
        }

        setSaving(true);

        try {
            await onSave(input);

        } catch (error) {
            setError(getApiErrorMessage(error));

        } finally {
            setSaving(false);
        }
    }

    return (
        <section
            className="note-form-card"
            aria-labelledby="note-form-heading"
        >

            <div className="note-form-header">

                <h2 id="note-form-heading">
                    {isEditing ? 'Edit Note' : 'Create New Note'}
                </h2>

                <button
                    type="button"
                    className="note-close-button"
                    aria-label="Close note form"
                    onClick={onCancel}
                    disabled={saving}
                >
                    <X size={22} />
                </button>

            </div>

            {error && (
                <div className="dashboard-error" role="alert">
                    {error}
                </div>
            )}

            <form
                className="note-form"
                onSubmit={handleSubmit}
            >

                <div className="note-form-group">

                    <label htmlFor="note-title">
                        Note title
                    </label>

                    <input
                        id="note-title"
                        type="text"
                        placeholder="Enter a title"
                        value={title}
                        onChange={(event) =>
                            setTitle(event.target.value)
                        }
                        required
                        disabled={saving}
                    />

                    <small>
                        {Array.from(title).length}/255 characters
                    </small>

                </div>

                <div className="note-form-group">

                    <span className="note-content-label">
                        Content
                    </span>

                    <RichTextEditor
                        initialContent={note?.content ?? ''}
                        onChange={setContent}
                        disabled={saving}
                    />

                </div>

                {!isEditing && <OrganizationFields category={category} tags={tags} categories={categories}
                    onCategoryChange={setCategory} onTagsChange={setTags} disabled={saving} />}

                <div className="note-form-actions">

                    <button
                        type="button"
                        className="note-cancel-button"
                        onClick={onCancel}
                        disabled={saving}
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        className="primary-note-button"
                        disabled={saving}
                    >
                        <Save size={18} />

                        {saving
                            ? 'Saving...'
                            : isEditing
                                ? 'Update Note'
                                : 'Save Note'}
                    </button>

                </div>

            </form>

        </section>
    );
}
