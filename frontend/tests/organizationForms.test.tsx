import { describe, expect, jest, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NoteForm } from '../src/components/NoteForm';
import { NoteOrganizationForm } from '../src/components/NoteOrganizationForm';
import type { Note, NoteInput, NoteOrganization } from '../src/types';

jest.mock('../src/components/RichTextEditor', () => ({ RichTextEditor: () => null }));
jest.mock('../src/services/api', () => ({ getApiErrorMessage: () => 'Server request failed.' }));
const note: Note = { id: 1, user_id: 1, title: 'Existing note', content: null, created_at: '', updated_at: '' };

describe('Organization form validation', () => {
    test('reports the category limit before creating a note', async () => {
        const user = userEvent.setup();
        const onSave = jest.fn<(value: NoteInput) => Promise<void>>();
        render(<NoteForm onSave={onSave} onCancel={() => {}} />);
        await user.type(screen.getByLabelText('Note title'), 'Test note');
        await user.type(screen.getByLabelText('Category (optional)'), 'a'.repeat(61));
        await user.click(screen.getByRole('button', { name: 'Save Note' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Category must be at most 60 characters');
        expect(onSave).not.toHaveBeenCalled();
    });

    test('reports the tag limit when editing labels', async () => {
        const user = userEvent.setup();
        const onSave = jest.fn<(value: NoteOrganization) => Promise<void>>();
        render(<NoteOrganizationForm note={note} categories={[]} onSave={onSave} onCancel={() => {}} />);
        await user.type(screen.getByLabelText('Tags (optional, one per line)'), 'a'.repeat(41));
        await user.click(screen.getByRole('button', { name: 'Save labels' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Enter up to 10 tags, each at most 40 characters');
        expect(onSave).not.toHaveBeenCalled();
    });

    test('uses the API error handler for a failed label save', async () => {
        const user = userEvent.setup();
        const onSave = jest.fn<(value: NoteOrganization) => Promise<void>>().mockRejectedValue(new Error('Private error'));
        render(<NoteOrganizationForm note={note} categories={[]} onSave={onSave} onCancel={() => {}} />);
        await user.click(screen.getByRole('button', { name: 'Save labels' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Server request failed.');
    });
});
