import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { io as ioc } from 'socket.io-client';
import { createChatServer } from '../app.js';

function createMockTokenVerifier() {
  return async (token) => {
    if (token === 'token-alice') return { uid: 'alice', email: 'alice@test.com', name: 'Alice' };
    if (token === 'token-bob') return { uid: 'bob', email: 'bob@test.com', name: 'Bob' };
    throw new Error('Invalid token');
  };
}

describe('WebSocket Server Integration Tests', () => {
  let httpServer;
  let io;
  let port;

  beforeAll(async () => {
    const server = createChatServer({
      clientOrigin: '*',
      tokenVerifier: createMockTokenVerifier(),
    });
    httpServer = server.httpServer;
    io = server.io;
    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        port = httpServer.address().port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    io.close();
    await new Promise((resolve) => httpServer.close(resolve));
  });

  function connectClient(token) {
    return ioc(`http://127.0.0.1:${port}`, {
      auth: { token },
      forceNew: true,
    });
  }

  it('rejects connections with missing or invalid tokens', async () => {
    const badClient = connectClient('invalid-token');
    const err = await new Promise((resolve) => {
      badClient.on('connect_error', resolve);
    });
    expect(err.message).toMatch(/Authentication error/);
    badClient.close();
  });

  it('authenticates valid users, tracks presence, and relays sanitized messages', async () => {
    const alice = connectClient('token-alice');
    const bob = connectClient('token-bob');

    await Promise.all([
      new Promise((res) => alice.on('connect', res)),
      new Promise((res) => bob.on('connect', res)),
    ]);

    const chatId = 'alice_bob';
    alice.emit('chat:join', chatId);
    bob.emit('chat:join', chatId);

    // Wait briefly for room joins
    await new Promise((r) => setTimeout(r, 50));

    const receivedPromise = new Promise((resolve) => {
      bob.once('message:new', resolve);
    });

    const ack = await new Promise((resolve) => {
      alice.emit(
        'message:send',
        {
          id: 'msg-1',
          chatId,
          text: '<script>alert(1)</script>Hello Bob!',
          recipientIds: ['alice', 'bob'],
        },
        resolve
      );
    });

    expect(ack.ok).toBe(true);
    const delivered = await receivedPromise;
    expect(delivered.senderId).toBe('alice');
    expect(delivered.text).toBe('&lt;script&gt;alert(1)&lt;/script&gt;Hello Bob!');

    alice.close();
    bob.close();
  });

  it('relays typing indicators between room members', async () => {
    const alice = connectClient('token-alice');
    const bob = connectClient('token-bob');

    await Promise.all([
      new Promise((res) => alice.on('connect', res)),
      new Promise((res) => bob.on('connect', res)),
    ]);

    const chatId = 'room-typing';
    alice.emit('chat:join', chatId);
    bob.emit('chat:join', chatId);
    await new Promise((r) => setTimeout(r, 50));

    const typingPromise = new Promise((resolve) => {
      bob.once('typing:update', resolve);
    });

    alice.emit('typing:start', { chatId, userName: 'Alice' });
    const event = await typingPromise;
    expect(event).toMatchObject({
      chatId,
      uid: 'alice',
      userName: 'Alice',
      isTyping: true,
    });

    alice.close();
    bob.close();
  });

  it('supports reconnection and presence updates', async () => {
    const alice = connectClient('token-alice');
    const bob = connectClient('token-bob');

    await Promise.all([
      new Promise((res) => alice.on('connect', res)),
      new Promise((res) => bob.on('connect', res)),
    ]);

    const offlinePromise = new Promise((resolve) => {
      bob.on('presence:update', (p) => {
        if (p.uid === 'alice' && p.online === false) resolve(p);
      });
    });

    alice.disconnect();
    const offlineEvent = await offlinePromise;
    expect(offlineEvent.online).toBe(false);

    const onlinePromise = new Promise((resolve) => {
      bob.on('presence:update', (p) => {
        if (p.uid === 'alice' && p.online === true) resolve(p);
      });
    });

    alice.connect();
    const onlineEvent = await onlinePromise;
    expect(onlineEvent.online).toBe(true);

    alice.close();
    bob.close();
  });
});
