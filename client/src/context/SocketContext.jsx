import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user, profile } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [presenceMap, setPresenceMap] = useState({});
  const [typingByChat, setTypingByChat] = useState({});
  const [directoryUsers, setDirectoryUsers] = useState([]);

  // Outgoing message/event queue for offline resilience
  const offlineQueueRef = useRef([]);

  const flushQueue = useCallback((activeSocket) => {
    if (!activeSocket?.connected || offlineQueueRef.current.length === 0) return;
    const pending = [...offlineQueueRef.current];
    offlineQueueRef.current = [];
    pending.forEach(({ event, payload, ack }) => {
      activeSocket.emit(event, payload, ack);
    });
  }, []);

  useEffect(() => {
    if (!user) {
      setSocket(null);
      setConnected(false);
      setPresenceMap({});
      setTypingByChat({});
      return;
    }

    let cancelled = false;
    let socketInstance = null;

    async function connectSocket() {
      const token = await user.getIdToken();
      if (cancelled) return;

      const wsUrl = import.meta.env.VITE_WS_URL || 'http://localhost:5000';
      socketInstance = io(wsUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
      });

      socketInstance.on('connect', () => {
        setConnected(true);
        setReconnecting(false);
        flushQueue(socketInstance);
      });

      socketInstance.on('disconnect', () => {
        setConnected(false);
      });

      socketInstance.io.on('reconnect_attempt', async () => {
        setReconnecting(true);
        try {
          const freshToken = await user.getIdToken(true);
          socketInstance.auth = { token: freshToken };
        } catch {
          // Keep existing token if refresh fails offline
        }
      });

      socketInstance.on('presence:snapshot', (snapshot) => {
        setPresenceMap(snapshot || {});
      });

      socketInstance.on('presence:update', ({ uid, online, lastSeen }) => {
        setPresenceMap((prev) => ({
          ...prev,
          [uid]: { online, lastSeen },
        }));
      });

      socketInstance.on('users:directory', (list) => {
        setDirectoryUsers(Array.isArray(list) ? list : []);
      });

      socketInstance.on('typing:update', ({ chatId, uid, userName, isTyping }) => {
        setTypingByChat((prev) => {
          const chatTyping = { ...(prev[chatId] || {}) };
          if (isTyping) {
            chatTyping[uid] = userName || 'Someone';
          } else {
            delete chatTyping[uid];
          }
          return { ...prev, [chatId]: chatTyping };
        });
      });

      setSocket(socketInstance);
    }

    connectSocket();

    return () => {
      cancelled = true;
      if (socketInstance) {
        socketInstance.disconnect();
      }
    };
  }, [user, flushQueue]);

  useEffect(() => {
    if (!socket || !connected || !user) return;
    socket.emit('user:announce', {
      uid: user.uid,
      name: profile?.name || user.displayName || 'User',
      email: user.email || '',
      photoURL: profile?.photoURL || user.photoURL || '',
      status: profile?.status || '',
    });
  }, [socket, connected, user, profile]);

  /**
   * Emit a Socket.IO event, or queue it if currently disconnected.
   */
  const emitWithQueue = useCallback(
    (event, payload, ack) => {
      if (socket && socket.connected) {
        socket.emit(event, payload, ack);
      } else {
        offlineQueueRef.current.push({ event, payload, ack });
      }
    },
    [socket]
  );

  const joinChats = useCallback(
    (chatIds) => {
      if (socket && socket.connected && chatIds?.length) {
        socket.emit('chat:join', chatIds);
      }
    },
    [socket]
  );

  const emitTyping = useCallback(
    (chatId, isTyping, userName) => {
      if (!socket || !socket.connected || !chatId) return;
      socket.emit(isTyping ? 'typing:start' : 'typing:stop', { chatId, userName });
    },
    [socket]
  );

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        reconnecting,
        presenceMap,
        typingByChat,
        directoryUsers,
        emitWithQueue,
        joinChats,
        emitTyping,
        queuedCount: offlineQueueRef.current.length,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
}
