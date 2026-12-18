/**
 * Convert Firestore Timestamp, Date, or epoch ms to a JS Date.
 * @param {any} value
 * @returns {Date|null}
 */
export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value?.toDate === 'function') return value.toDate();
  if (typeof value === 'number') return new Date(value);
  if (typeof value?.seconds === 'number') return new Date(value.seconds * 1000);
  return null;
}

/**
 * Format message time as HH:MM (e.g. 09:42 AM).
 * @param {any} value
 * @returns {string}
 */
export function formatMessageTime(value) {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Format chat list preview timestamp (Today -> HH:MM, Yesterday, or short date).
 * @param {any} value
 * @returns {string}
 */
export function formatChatTimestamp(value) {
  const date = toDate(value);
  if (!date) return '';
  const now = new Date();
  const diffDays = Math.floor((now.setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86400000);
  if (diffDays === 0) return formatMessageTime(date);
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

/**
 * Format "last seen" relative string.
 * @param {any} value
 * @returns {string}
 */
export function formatLastSeen(value) {
  const date = toDate(value);
  if (!date) return 'Offline';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Last seen just now';
  if (diffSec < 3600) return `Last seen ${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `Last seen at ${formatMessageTime(date)}`;
  return `Last seen ${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}
