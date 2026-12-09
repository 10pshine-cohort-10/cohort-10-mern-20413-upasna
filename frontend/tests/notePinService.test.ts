import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import api from '../src/services/api';
import { setNotePinned, setNoteOrganization } from '../src/services/noteService';

jest.mock('../src/services/api', () => ({
    __esModule: true,
    default: { patch: jest.fn() }
}));

const patch = jest.mocked(api.patch);

describe('Note pin API service', () => {
    beforeEach(() => { jest.resetAllMocks(); });

    test.each([true, false])('sends a boolean pin status %s with the token', async (pinned) => {
        const data = { success: true, message: 'Note pin status changed successfully!' };
        patch.mockResolvedValue({ data });
        await expect(setNotePinned(42, pinned, 'test-token')).resolves.toEqual(data);
        expect(patch).toHaveBeenCalledWith('/notes/42/pin', { is_pinned: pinned }, {
            headers: { Authorization: 'Bearer test-token' }
        });
    });

    test('preserves API errors', async () => {
        const error = new Error('Request failed.');
        patch.mockRejectedValue(error);
        await expect(setNotePinned(42, true, 'test-token')).rejects.toBe(error);
    });
});


test('sends complete organization assignment with authentication', async () => {
    const labels = { category: 'Work', tags: ['Tasks'] };
    const data = { success: true, message: 'Labels saved' };
    patch.mockResolvedValue({ data });
    await expect(setNoteOrganization(42, labels, 'test-token')).resolves.toEqual(data);
    expect(patch).toHaveBeenCalledWith('/notes/42/organization', labels, { headers: { Authorization: 'Bearer test-token' } });
});
