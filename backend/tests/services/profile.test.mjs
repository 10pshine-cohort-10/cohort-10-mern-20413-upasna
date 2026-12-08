import { expect } from 'chai';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
/** @type {typeof import('../../src/services/profileService.js')} */
const service = require('../../src/services/profileService');
/** @type {typeof import('../../src/models/profileModel.js')} */
const model = require('../../src/models/profileModel');

describe('Profile Service Unit Tests', function () {
    const original = model.getAccount;
    afterEach(() => { model.getAccount = original; });

    it('rejects invalid profile input before accessing the database', async () => {
        model.getAccount = async () => { throw new Error('Unexpected query'); };
        for (const body of [null, {}, { name: 'A', email: 'bad', currentPassword: 'Password123!' },
            { name: ' ', email: 'user@example.com', currentPassword: 'Password123!' }]) {
            expect((await service.updateProfile(1, body)).kind).to.equal('invalid');
        }
    });

    it('rejects short, identical and oversized new passwords before accessing the database', async () => {
        model.getAccount = async () => { throw new Error('Unexpected query'); };
        for (const newPassword of ['short', 'Password123!', 'a'.repeat(73)]) {
            expect((await service.changePassword(1, { currentPassword: 'Password123!', newPassword })).kind).to.equal('invalid');
        }
    });

    it('returns only public profile fields', async () => {
        const row = { id: 1, name: 'Test', email: 'user@example.com', password: 'private', created_at: new Date() };
        model.getAccount = async () => /** @type {import('../../src/models/profileModel.js').AccountRow} */ (/** @type {unknown} */ (row));
        const result = await service.getProfile(1);
        expect(result).to.deep.equal({ kind: 'success', profile: { id: row.id, name: row.name, email: row.email, created_at: row.created_at } });
    });

    it('reports a missing account without exposing credentials', async () => {
        model.getAccount = async () => undefined;
        expect((await service.getProfile(1)).kind).to.equal('notFound');
    });
});
