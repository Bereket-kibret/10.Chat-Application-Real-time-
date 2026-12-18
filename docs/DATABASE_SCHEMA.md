# Firestore Database Schema

## Collections

### `users/{uid}`
| Field | Type | Description |
| :--- | :--- | :--- |
| `uid` | `string` | Firebase Auth UID |
| `name` | `string` | Display name (max 80 chars) |
| `email` | `string` | User email address |
| `photoURL` | `string` | Avatar URL (Firebase Storage or Google photo) |
| `status` | `string` | User bio / status line |
| `isOnline` | `boolean` | Updated by WebSocket server |
| `lastSeen` | `timestamp` | Server timestamp of last activity |

#### Subcollection: `users/{uid}/blocked/{blockedId}`
| Field | Type | Description |
| :--- | :--- | :--- |
| `blockedAt` | `timestamp` | When the user was blocked |

---

### `chats/{chatId}`
Direct chats use deterministic IDs (`[uidA, uidB].sort().join('_')`); group chats use auto-generated IDs.

| Field | Type | Description |
| :--- | :--- | :--- |
| `type` | `'direct' \| 'group'` | Conversation type |
| `name` | `string` | Group name (groups only) |
| `iconURL` | `string` | Group icon URL (groups only) |
| `members` | `string[]` | Array of member UIDs |
| `createdBy` | `string` | Creator UID |
| `lastMessage` | `object \| null` | `{ id, text, senderId, type, createdAt }` |
| `unreadCounts` | `map<string, number>` | Per-UID unread message counter |
| `updatedAt` | `timestamp` | Last activity timestamp |

#### Subcollection: `chats/{chatId}/messages/{msgId}`
| Field | Type | Description |
| :--- | :--- | :--- |
| `senderId` | `string` | Sender UID |
| `text` | `string` | Sanitized message text |
| `type` | `'text' \| 'image' \| 'file' \| 'audio'` | Message payload type |
| `fileURL` | `string` | Firebase Storage download URL |
| `fileName` | `string` | Original filename |
| `replyTo` | `object \| null` | `{ id, senderName, text }` |
| `reactions` | `map<string, string[]>` | Emoji -> array of UIDs |
| `readBy` | `string[]` | UIDs who read the message |
| `deliveredTo` | `string[]` | UIDs who received the message |
| `edited` | `boolean` | Whether message was edited |
| `deleted` | `boolean` | Soft-delete flag |
| `createdAt` | `timestamp` | Server timestamp |

---

### `reports/{reportId}`
| Field | Type | Description |
| :--- | :--- | :--- |
| `reporterId` | `string` | UID of reporting user |
| `targetUid` | `string` | UID of reported user |
| `reason` | `string` | Report reason |
| `createdAt` | `timestamp` | Server timestamp |
