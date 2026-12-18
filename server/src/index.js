import 'dotenv/config';
import { createChatServer } from './app.js';
import { initFirebaseAdmin } from './config/firebaseAdmin.js';

initFirebaseAdmin();

const PORT = Number(process.env.PORT) || 5000;
const { httpServer } = createChatServer();

httpServer.listen(PORT, () => {
  console.log(`WebSocket server listening on http://localhost:${PORT}`);
});

function shutdown() {
  console.log('Shutting down WebSocket server...');
  httpServer.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
