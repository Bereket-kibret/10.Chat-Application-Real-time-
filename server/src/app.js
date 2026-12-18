import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { registerSocketHandlers } from './socket/socketHandler.js';

/**
 * Create the Express + Socket.IO server instance.
 * Exported as a factory so integration tests can spin up isolated instances.
 *
 * @param {object} [options]
 * @param {string|string[]} [options.clientOrigin]
 * @param {(token: string) => Promise<object>} [options.tokenVerifier]
 */
export function createChatServer(options = {}) {
  const clientOrigin = options.clientOrigin || process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'realtime-chat-websocket-server',
      timestamp: new Date().toISOString(),
    });
  });

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: clientOrigin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 20000,
    pingInterval: 10000,
  });

  io.use(createAuthMiddleware(options.tokenVerifier));
  const socketState = registerSocketHandlers(io);

  return { app, httpServer, io, socketState };
}
