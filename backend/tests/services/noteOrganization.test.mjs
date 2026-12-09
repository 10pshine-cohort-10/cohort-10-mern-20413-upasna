import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** @type {typeof import('../../src/services/noteOrganization.js')} */
const { validateOrganization } = require('../../src/services/noteOrganization');

describe('Note organization Unicode validation', function () {
    it('rejects an unpaired high surrogate in a category', function () {
        assert.equal(validateOrganization('\uD800', []).kind, 'invalid');
    });

    it('rejects an unpaired low surrogate in a category', function () {
        assert.equal(validateOrganization('\uDC00', []).kind, 'invalid');
    });

    it('rejects unpaired surrogates in tags', function () {
        assert.equal(validateOrganization(null, ['\uD800']).kind, 'invalid');
        assert.equal(validateOrganization(null, ['\uDC00']).kind, 'invalid');
    });

    it('preserves valid supplementary Unicode characters', function () {
        const category = 'Study \u{1F4DA}';
        const tags = ['\u{1F31F} Important'];
        assert.deepEqual(validateOrganization(category, tags), {
            kind: 'success',
            organization: { category, tags }
        });
    });
});
