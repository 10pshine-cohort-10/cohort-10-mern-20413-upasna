import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Note, NoteOrganization } from '../types';
import { getApiErrorMessage } from '../services/api';
import { normalizeOrganization } from '../utils/noteOrganization';
import { OrganizationFields } from './OrganizationFields';

interface Props {
    note: Note;
    categories: string[];
    onSave: (value: NoteOrganization) => Promise<void>;
    onCancel: () => void;
}

export function NoteOrganizationForm({ note, categories, onSave, onCancel }: Props) {
    const [category, setCategory] = useState(note.category ?? '');
    const [tags, setTags] = useState((note.tags ?? []).join('\n'));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving) return;
        setError('');
        let labels: NoteOrganization;
        try {
            labels = normalizeOrganization(category, tags);
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Invalid note labels.');
            return;
        }
        setSaving(true);
        try {
            await onSave(labels);
        } catch (error) {
            setError(getApiErrorMessage(error));
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="note-form-card" aria-labelledby="organization-heading">
            <div className="note-form-header"><h2 id="organization-heading">Organize {note.title}</h2></div>
            {error && <div className="dashboard-error" role="alert">{error}</div>}
            <form className="note-form" onSubmit={submit}>
                <OrganizationFields category={category} tags={tags} categories={categories}
                    onCategoryChange={setCategory} onTagsChange={setTags} disabled={saving} />
                <div className="note-form-actions">
                    <button type="button" className="note-cancel-button" onClick={onCancel} disabled={saving}>Cancel</button>
                    <button type="submit" className="primary-note-button" disabled={saving}>{saving ? 'Saving...' : 'Save labels'}</button>
                </div>
            </form>
        </section>
    );
}
