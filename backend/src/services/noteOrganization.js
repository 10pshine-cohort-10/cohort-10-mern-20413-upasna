/** @typedef {import('../types').NoteOrganization} NoteOrganization */
/** @typedef {{kind: 'invalid', message: string} | {kind: 'success', organization: NoteOrganization}} OrganizationResult */

const MAX_CATEGORY_LENGTH = 60;
const MAX_TAG_LENGTH = 40;
const MAX_TAGS = 10;

/**
 * Validate a human-readable label without control characters or invalid Unicode.
 * @param {string} value
 * @param {number} maxLength
 */
function isValidLabel(value, maxLength) {
    return value.length > 0 && Array.from(value).length <= maxLength && !/[\p{Cc}\p{Cs}]/u.test(value);
}

/**
 * Validate a complete category/tag assignment. Preserve display spelling,
 * deduplicate tags case-insensitively and normalize surrounding whitespace.
 * @param {unknown} category
 * @param {unknown} tags
 * @returns {OrganizationResult}
 */
function validateOrganization(category, tags) {
    if (category !== null && typeof category !== 'string') {
        return { kind: 'invalid', message: 'Category must be a string or null.' };
    }
    const cleanCategory = category === null ? null : category.trim().normalize('NFC');
    if (cleanCategory !== null && !isValidLabel(cleanCategory, MAX_CATEGORY_LENGTH)) {
        return { kind: 'invalid', message: 'Category must contain 1 to 60 characters without control characters or invalid Unicode.' };
    }
    if (!Array.isArray(tags) || tags.length > MAX_TAGS) {
        return { kind: 'invalid', message: 'Tags must be an array of at most 10 strings.' };
    }
    /** @type {string[]} */
    const cleanTags = [];
    /** @type {Set<string>} */
    const seen = new Set();
    for (const tag of tags) {
        if (typeof tag !== 'string') {
            return { kind: 'invalid', message: 'Each tag must be a string.' };
        }
        const cleanTag = tag.trim().normalize('NFC');
        if (!isValidLabel(cleanTag, MAX_TAG_LENGTH)) {
            return { kind: 'invalid', message: 'Each tag must contain 1 to 40 characters without control characters or invalid Unicode.' };
        }
        const key = cleanTag.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            cleanTags.push(cleanTag);
        }
    }
    return { kind: 'success', organization: { category: cleanCategory, tags: cleanTags } };
}

module.exports = { validateOrganization };
