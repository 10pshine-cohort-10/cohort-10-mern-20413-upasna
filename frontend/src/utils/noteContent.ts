
import DOMPurify from 'dompurify';

const RICH_TEXT_PREFIX = 'notes-rich-html:v1\n';

// Allow only supported formatting elements
export function sanitizeHtml(html: string): string {
    return DOMPurify.sanitize(html, {
        ALLOWED_TAGS: [
            'p', 'br', 'strong', 'b', 'em', 'i',
            's', 'strike', 'del', 'u',
            'h1', 'h2', 'h3',
            'ul', 'ol', 'li',
            'blockquote', 'pre', 'code', 'hr'
        ],
        ALLOWED_ATTR: ['start'],
        ALLOW_DATA_ATTR: false,
        ALLOW_ARIA_ATTR: false
    });
}

// Safely convert existing plain text into HTML
function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Prepare content for the editor or dashboard
export function getNoteHtml(
    content: string | null
): string {
    if (!content) {
        return '<p></p>';
    }

    if (content.startsWith(RICH_TEXT_PREFIX)) {
        return sanitizeHtml(
            content.slice(RICH_TEXT_PREFIX.length)
        );
    }

    return '<p>' +
        escapeHtml(content)
            .replace(/\r\n?|\n/g, '<br>') +
        '</p>';
}

// Prepare rich text for database storage
export function encodeNoteHtml(html: string): string {
    return RICH_TEXT_PREFIX + sanitizeHtml(html);
}
