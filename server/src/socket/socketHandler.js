import { sanitizeText } from '../utils/sanitize.js';
import { updateUserLastSeen } from '../config/firebaseAdmin.js';

/**
 * Register all real-time Socket.IO event handlers.
 * Tracks multi-tab connections per user so presence accurately reflects
 * whether at least one active socket is connected.
 *
 * @param {import('socket.io').Server} io
 */
export function registerSocketHandlers(io) {
  // Map<uid, { sockets: Set<string>, lastSeen: number }>
  const presenceMap = new Map();
  // Map<uid, { uid, name, email, photoURL, status, lastSeen }> for cross-browser discovery
  const userDirectory = new Map();

  function getOnlineUsers() {
    const result = {};
    for (const [uid, info] of presenceMap.entries()) {
      result[uid] = {
        online: info.sockets.size > 0,
        lastSeen: info.lastSeen,
      };
    }
    return result;
  }

  io.on('connection', (socket) => {
    const { uid } = socket.user;

    // Personal room for direct notifications (new chat invites, etc.)
    socket.join(`user:${uid}`);

    // Track presence
    const existing = presenceMap.get(uid) || { sockets: new Set(), lastSeen: Date.now() };
    const wasOffline = existing.sockets.size === 0;
    existing.sockets.add(socket.id);
    existing.lastSeen = Date.now();
    presenceMap.set(uid, existing);

    // Send full presence snapshot & directory to newly connected client
    socket.emit('presence:snapshot', getOnlineUsers());
    socket.emit('users:directory', Array.from(userDirectory.values()));

    // Register/announce user profile for real-time cross-browser user discovery
    userDirectory.set(uid, {
      uid,
      name: socket.user.name || 'User',
      email: socket.user.email || '',
      photoURL: '',
      status: 'Hey there! I am using PulseChat.',
      lastSeen: existing.lastSeen,
    });
    io.emit('users:directory', Array.from(userDirectory.values()));

    socket.on('user:announce', (profile) => {
      if (!profile || !uid) return;
      userDirectory.set(uid, {
        uid,
        name: sanitizeText(profile.name || socket.user.name || 'User'),
        email: profile.email || socket.user.email || '',
        photoURL: profile.photoURL || '',
        status: sanitizeText(profile.status || ''),
        lastSeen: Date.now(),
      });
      io.emit('users:directory', Array.from(userDirectory.values()));
    });

    if (wasOffline) {
      io.emit('presence:update', {
        uid,
        online: true,
        lastSeen: existing.lastSeen,
      });
      updateUserLastSeen(uid, true);
    }

    // Join chat rooms
    socket.on('chat:join', (chatIds) => {
      const list = Array.isArray(chatIds) ? chatIds : [chatIds];
      for (const chatId of list) {
        if (typeof chatId === 'string' && chatId.trim()) {
          socket.join(`chat:${chatId}`);
        }
      }
    });

    socket.on('chat:leave', (chatId) => {
      if (typeof chatId === 'string' && chatId.trim()) {
        socket.leave(`chat:${chatId}`);
      }
    });

    // Notify specific users when a new chat or group is created/updated
    socket.on('chat:notify', ({ memberIds, chat }) => {
      if (!Array.isArray(memberIds) || !chat) return;
      for (const memberId of memberIds) {
        if (typeof memberId === 'string' && memberId !== uid) {
          io.to(`user:${memberId}`).emit('chat:updated', chat);
        }
      }
    });

    // Relay new message in real time (persisted in Firestore by client)
    socket.on('message:send', (payload, ack) => {
      if (!payload || typeof payload.chatId !== 'string') {
        if (typeof ack === 'function') ack({ ok: false, error: 'Invalid payload' });
        return;
      }

      const sanitizedMessage = {
        ...payload,
        senderId: uid,
        text: typeof payload.text === 'string' ? sanitizeText(payload.text) : '',
        deliveredAt: Date.now(),
      };

      socket.to(`chat:${payload.chatId}`).emit('message:new', sanitizedMessage);

      // Also notify members in their personal rooms so unread counts update even if not joined
      if (Array.isArray(payload.recipientIds)) {
        for (const recipientId of payload.recipientIds) {
          if (recipientId !== uid) {
            io.to(`user:${recipientId}`).emit('message:notification', {
              chatId: payload.chatId,
              message: sanitizedMessage,
            });
          }
        }
      }

      if (typeof ack === 'function') {
        ack({ ok: true, id: payload.id, deliveredAt: sanitizedMessage.deliveredAt });
      }
    });

    // Message edit relay
    socket.on('message:edit', ({ chatId, messageId, text }) => {
      if (!chatId || !messageId) return;
      socket.to(`chat:${chatId}`).emit('message:edited', {
        chatId,
        messageId,
        text: sanitizeText(text),
        editedAt: Date.now(),
      });
    });

    // Message delete relay
    socket.on('message:delete', ({ chatId, messageId }) => {
      if (!chatId || !messageId) return;
      socket.to(`chat:${chatId}`).emit('message:deleted', {
        chatId,
        messageId,
      });
    });

    // Message reaction relay
    socket.on('message:reaction', ({ chatId, messageId, emoji, action }) => {
      if (!chatId || !messageId || !emoji) return;
      socket.to(`chat:${chatId}`).emit('message:reacted', {
        chatId,
        messageId,
        emoji,
        uid,
        action,
      });
    });

    // Pin / unpin message relay
    socket.on('message:pin', ({ chatId, pinnedMessage }) => {
      if (!chatId) return;
      socket.to(`chat:${chatId}`).emit('message:pinned', {
        chatId,
        pinnedMessage: pinnedMessage || null,
      });
    });

    // Clear chat history / delete chat relay
    socket.on('chat:clear', ({ chatId }) => {
      if (!chatId) return;
      socket.to(`chat:${chatId}`).emit('chat:cleared', { chatId });
    });

    socket.on('chat:delete', ({ chatId, memberIds }) => {
      if (!chatId) return;
      socket.to(`chat:${chatId}`).emit('chat:deleted', { chatId });
      if (Array.isArray(memberIds)) {
        for (const memberId of memberIds) {
          if (typeof memberId === 'string' && memberId !== uid) {
            io.to(`user:${memberId}`).emit('chat:deleted', { chatId });
          }
        }
      }
    });

    // WebRTC Voice / Video Call signaling
    socket.on('call:offer', ({ targetUid, chatId, offer, callType, callerName, callerPhoto }) => {
      if (!targetUid || !offer) return;
      io.to(`user:${targetUid}`).emit('call:incoming', {
        fromUid: uid,
        callerName: sanitizeText(callerName || socket.user.name),
        callerPhoto: callerPhoto || '',
        chatId,
        offer,
        callType: callType === 'video' ? 'video' : 'audio',
      });
    });

    socket.on('call:answer', ({ targetUid, answer }) => {
      if (!targetUid || !answer) return;
      io.to(`user:${targetUid}`).emit('call:answered', {
        fromUid: uid,
        answer,
      });
    });

    socket.on('call:ice-candidate', ({ targetUid, candidate }) => {
      if (!targetUid || !candidate) return;
      io.to(`user:${targetUid}`).emit('call:ice-candidate', {
        fromUid: uid,
        candidate,
      });
    });

    socket.on('call:reject', ({ targetUid }) => {
      if (!targetUid) return;
      io.to(`user:${targetUid}`).emit('call:rejected', { fromUid: uid });
    });

    socket.on('call:end', ({ targetUid }) => {
      if (!targetUid) return;
      io.to(`user:${targetUid}`).emit('call:ended', { fromUid: uid });
    });

    // Delivery & Read receipts
    socket.on('message:delivered', ({ chatId, messageIds }) => {
      if (!chatId || !Array.isArray(messageIds)) return;
      socket.to(`chat:${chatId}`).emit('message:status', {
        chatId,
        messageIds,
        status: 'delivered',
        uid,
      });
    });

    socket.on('message:read', ({ chatId, messageIds }) => {
      if (!chatId || !Array.isArray(messageIds)) return;
      socket.to(`chat:${chatId}`).emit('message:status', {
        chatId,
        messageIds,
        status: 'read',
        uid,
      });
    });

    // Typing indicators
    socket.on('typing:start', ({ chatId, userName }) => {
      if (!chatId) return;
      socket.to(`chat:${chatId}`).emit('typing:update', {
        chatId,
        uid,
        userName: sanitizeText(userName || socket.user.name),
        isTyping: true,
      });
    });

    socket.on('typing:stop', ({ chatId }) => {
      if (!chatId) return;
      socket.to(`chat:${chatId}`).emit('typing:update', {
        chatId,
        uid,
        isTyping: false,
      });
    });

    // Disconnect handling
    socket.on('disconnect', () => {
      const entry = presenceMap.get(uid);
      if (!entry) return;
      entry.sockets.delete(socket.id);
      entry.lastSeen = Date.now();

      if (entry.sockets.size === 0) {
        io.emit('presence:update', {
          uid,
          online: false,
          lastSeen: entry.lastSeen,
        });
        updateUserLastSeen(uid, false);
      }
    });
  });

  return { presenceMap, getOnlineUsers };
}
