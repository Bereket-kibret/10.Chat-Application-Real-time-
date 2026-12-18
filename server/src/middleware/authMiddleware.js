import { verifyFirebaseToken } from '../config/firebaseAdmin.js';

function isFirebaseConfigured() {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST
  );
}

/**
 * Create Socket.IO authentication middleware.
 * Accepts an optional custom verifier for unit/integration testing.
 * @param {(token: string) => Promise<object>} [tokenVerifier]
 */
export function createAuthMiddleware(tokenVerifier = verifyFirebaseToken) {
  return async (socket, next) => {
    try {
      const token =
        socket.handshake?.auth?.token ||
        socket.handshake?.headers?.authorization?.replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Authentication error: Missing token'));
      }

      // Allow local demo tokens only when Firebase Admin credentials are not configured
      if (!isFirebaseConfigured() && token.startsWith('demo-token:')) {
        const raw = Buffer.from(token.slice('demo-token:'.length), 'base64').toString('utf8');
        const demoUser = JSON.parse(raw);
        if (demoUser?.uid) {
          socket.user = {
            uid: demoUser.uid,
            email: demoUser.email || '',
            name: demoUser.name || demoUser.email || 'User',
          };
          return next();
        }
      }

      const decoded = await tokenVerifier(token);
      if (!decoded || !decoded.uid) {
        return next(new Error('Authentication error: Invalid token payload'));
      }

      socket.user = {
        uid: decoded.uid,
        email: decoded.email || '',
        name: decoded.name || decoded.email || 'User',
      };

      return next();
    } catch (err) {
      return next(new Error(`Authentication error: ${err.message || 'Invalid token'}`));
    }
  };
}
