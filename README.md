# PulseChat — Real-Time Chat Application

A full-stack real-time messaging application built with **React 18**, **Node.js + Socket.IO**, and **Firebase** (Auth, Firestore, Storage).

## Features

- **Authentication**: Email/password, Google Sign-In, password reset, and protected routes.
- **Real-Time WebSocket Events**: Instant message relay, typing indicators, and multi-tab online/offline presence with `lastSeen` via Socket.IO + Firebase Admin token verification.
- **1-to-1 & Group Chats**: Deterministic direct rooms, group creation, icon upload, and member management.
- **Message History & Offline Support**: Firestore persistence with infinite scroll pagination and an automatic WebSocket reconnect/offline queue.
- **Rich Messaging**: Image/file sharing (size & type validated), voice messages, emoji picker, reactions, replies, edit/delete, delivery/read checkmarks, unread counters, in-chat search, block/report, browser notifications, and dark/light mode.
- **Security**: Firestore & Storage security rules, XSS sanitization (`DOMPurify` + server-side escaping), `helmet`, and JWT verification on WebSocket handshakes.

## Project Structure

```text
├── client/          # React 18 + Vite + Tailwind CSS + Firebase Web SDK + Socket.IO client
├── server/          # Node.js + Express + Socket.IO + Firebase Admin SDK
├── firebase/        # Firestore & Storage security rules + indexes
├── docs/            # Architecture diagram, DB schema, and user manual
└── firebase.json    # Firebase Hosting & Emulator Suite configuration
```

## Setup Instructions

### 1. Prerequisites
- Node.js 18+ (tested with Node 22)
- A Firebase project (or Firebase CLI for local Emulator Suite)

### 2. Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
```

### 3. Configure Environment Variables
1. Copy `server/.env.example` to `server/.env` and configure either:
   - `GOOGLE_APPLICATION_CREDENTIALS` / `FIREBASE_SERVICE_ACCOUNT_JSON` for a real Firebase project, **or**
   - `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` for the local Firebase Emulator Suite.
2. Copy `client/.env.example` to `client/.env` and fill in your Firebase Web SDK keys (or set `VITE_USE_EMULATOR=true` for local emulators).

### 4. Run Locally
```bash
# Terminal 1: WebSocket server
npm run dev:server

# Terminal 2: React frontend
npm run dev:client
```

### 5. Run Tests
```bash
npm run test:server
npm run test:client
```

## Deployment
- **Frontend**: Build `client/dist` (`npm run build:client`) and deploy with `firebase deploy --only hosting,firestore,storage`.
- **WebSocket Server**: Deploy `server/` to Render, Railway, or Google Cloud Run with `CLIENT_ORIGIN` and Firebase Admin credentials set.

## Documentation
- [Architecture & Diagram](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [User Manual](docs/USER_MANUAL.md)
