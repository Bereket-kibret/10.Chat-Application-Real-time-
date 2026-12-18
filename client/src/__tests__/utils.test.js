import { describe, it, expect } from 'vitest';
import { sanitizeInput } from '../utils/sanitize';
import { validateUploadFile, MAX_AVATAR_BYTES } from '../utils/validators';
import { formatLastSeen, formatMessageTime } from '../utils/formatTime';

describe('Client Utilities', () => {
  it('sanitizes HTML tags to prevent XSS', () => {
    expect(sanitizeInput('<img src=x onerror=alert(1)>Hello')).toBe('Hello');
    expect(sanitizeInput('  Plain text  ')).toBe('Plain text');
  });

  it('validates file uploads for size and MIME type', () => {
    const validImg = { size: 1024, type: 'image/png', name: 'pic.png' };
    expect(validateUploadFile(validImg, { maxBytes: MAX_AVATAR_BYTES, imageOnly: true }).valid).toBe(true);

    const tooLarge = { size: 10 * 1024 * 1024, type: 'image/png', name: 'big.png' };
    expect(validateUploadFile(tooLarge, { maxBytes: MAX_AVATAR_BYTES, imageOnly: true }).valid).toBe(false);

    const wrongType = { size: 1024, type: 'application/x-msdownload', name: 'bad.exe' };
    expect(validateUploadFile(wrongType).valid).toBe(false);
  });

  it('formats timestamps and lastSeen strings', () => {
    expect(formatMessageTime(Date.now())).toMatch(/\d{1,2}:\d{2}/);
    expect(formatLastSeen(Date.now() - 10_000)).toBe('Last seen just now');
    expect(formatLastSeen(Date.now() - 5 * 60_000)).toBe('Last seen 5m ago');
  });
});
