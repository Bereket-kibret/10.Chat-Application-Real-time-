# System Architecture

## Overview

PulseChat separates **ephemeral real-time events** from **persistent data** so each technology plays a genuine, non-redundant role:

- **React 18 + Tailwind CSS (`client/`)**: Responsive WhatsApp-style UI, routing, Context API state management, offline message queuing, and Firestore local cache persistence.
- **Node.js + Express + Socket.IO (`server/`)**: Low-latency WebSocket relay for typing indicators, multi-tab online/offline presence, instant message delivery notifications, and read/delivery acks. Every socket connection is authenticated using the Firebase Admin SDK.
- **Firebase (`firebase/`)**:
  - **Firebase Auth**: Email/password, Google Sign-In, password reset, and JWT ID token issuance.
  - **Cloud Firestore**: Permanent storage for `users`, `chats`, and paginated `messages`, with offline IndexedDB persistence and per-user/per-room security rules.
  - **Firebase Storage**: Avatars, images, voice notes, and file attachments with strict size and MIME-type security rules.

## Architecture Diagram

```mermaid
flowchart LR
    User["Browser / Mobile Client (React 18 + Tailwind)"]
    Auth["Firebase Auth"]
    FS["Cloud Firestore (Offline Cache + History)"]
    ST["Firebase Storage (Images / Files / Voice)"]
    WS["Node.js + Socket.IO Server (Auth Middleware + Presence + Typing)"]
    Admin["Firebase Admin SDK"]

    User <-->|"Sign In / ID Token"| Auth
    User <-->|"Persist & Paginate Messages"| FS
    User <-->|"Upload / Download Media"| ST
    User <-->|"WSS: Typing, Presence, Live Events"| WS
    WS -->|"Verify ID Token & Update lastSeen"| Admin
    Admin --> Auth
    Admin --> FS
```

## Reconnection & Offline Resilience

1. **WebSocket Outgoing Queue**: When the Socket.IO client is offline, `emitWithQueue` buffers outgoing events in memory and flushes them automatically upon `connect`.
2. **Firestore Offline Persistence**: Enabled via `persistentLocalCache` + `persistentMultipleTabManager`, allowing users to read cached messages and queue writes offline.
