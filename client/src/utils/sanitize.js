import DOMPurify from 'dompurify';

/**
 * Sanitize user-generated text to prevent XSS.
 * Strips all HTML tags while preserving plain text.
 * @param {string} text
 * @returns {string}
 */
export function sanitizeInput(text) {
  if (typeof text !== 'string') return '';
  return DOMPurify.sanitize(text, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim();
}
