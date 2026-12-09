import { describe, expect, test } from '@jest/globals';
import { isProfileUpdatedState } from '../src/utils/profileNavigation';

describe('Profile navigation state', () => {
    test('recognizes only a literal true update flag', () => {
        expect(isProfileUpdatedState({ profileUpdated: true })).toBe(true);
        for (const state of [null, undefined, false, 1, 'true', {}, { profileUpdated: false }, { profileUpdated: 'true' }, { profileUpdated: 1 }]) {
            expect(isProfileUpdatedState(state)).toBe(false);
        }
    });
});
