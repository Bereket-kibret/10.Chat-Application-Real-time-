import admin from 'firebase-admin';
import fs from 'fs';

let firebaseApp = null;

/**
 * Initialize Firebase Admin SDK from environment variables.
 * Supports:
 * 1. FIREBASE_SERVICE_ACCOUNT_JSON (inline JSON string)
 * 2. GOOGLE_APPLICATION_CREDENTIALS (file path)
 * 3. FIREBASE_AUTH_EMULATOR_HOST (local Firebase Emulator Suite)
 */
export function initFirebaseAdmin() {
  if (firebaseApp) return firebaseApp;
  if (admin.apps.length > 0) {
    firebaseApp = admin.apps[0];
    return firebaseApp;
  }

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const projectId = process.env.FIREBASE_PROJECT_ID || 'demo-chat-app';

  if (serviceAccountJson) {
    const parsed = JSON.parse(serviceAccountJson);
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(parsed),
    });
  } else if (credentialsPath && fs.existsSync(credentialsPath)) {
    const raw = fs.readFileSync(credentialsPath, 'utf8');
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(raw)),
    });
  } else if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    firebaseApp = admin.initializeApp({ projectId });
  } else {
    // Fallback for local dev without credentials (token verification will fail unless mocked or emulator is used)
    firebaseApp = admin.initializeApp({ projectId });
  }

  return firebaseApp;
}

/**
 * Verify a Firebase ID token.
 * @param {string} idToken
 * @returns {Promise<admin.auth.DecodedIdToken>}
 */
export async function verifyFirebaseToken(idToken) {
  initFirebaseAdmin();
  return admin.auth().verifyIdToken(idToken);
}

/**
 * Update user's lastSeen timestamp in Firestore when available.
 * Fails silently if Firestore Admin is not configured in local/test mode.
 */
export async function updateUserLastSeen(uid, isOnline) {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.FIRESTORE_EMULATOR_HOST) {
      return;
    }
    initFirebaseAdmin();
    await admin.firestore().collection('users').doc(uid).set(
      {
        isOnline,
        lastSeen: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn(`[firebaseAdmin] Could not update lastSeen for ${uid}:`, err.message);
  }
}
