export const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB

export const ALLOWED_ATTACHMENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
];

/**
 * Validate a file before uploading to Firebase Storage.
 * @param {File|Blob} file
 * @param {{ maxBytes?: number, allowedTypes?: string[], imageOnly?: boolean }} [options]
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateUploadFile(file, options = {}) {
  if (!file) return { valid: false, error: 'No file selected.' };

  const maxBytes = options.maxBytes ?? MAX_ATTACHMENT_BYTES;
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return { valid: false, error: `File exceeds the ${mb} MB size limit.` };
  }

  const type = file.type || '';
  if (options.imageOnly && !type.startsWith('image/')) {
    return { valid: false, error: 'Only image files are allowed.' };
  }

  const allowed = options.allowedTypes ?? ALLOWED_ATTACHMENT_TYPES;
  if (!options.imageOnly && type && !allowed.includes(type) && !type.startsWith('image/') && !type.startsWith('audio/')) {
    return { valid: false, error: `Unsupported file type: ${type}` };
  }

  return { valid: true };
}
