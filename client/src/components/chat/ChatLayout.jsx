import { useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import {
  subscribeToUserChats,
  createOrGetDirectChat,
  createOrGetSavedMessages,
  syncIncomingDemoMessage,
  syncIncomingDemoChat,
  editMessage,
  deleteMessage,
  toggleMessageReaction,
  pinChatMessage,
  clearChatHistory,
  deleteChatRoom,
} from '../../services/chatService';
import { getUserProfile } from '../../services/userService';
import { useNotifications } from '../../hooks/useNotifications';
import ConnectionBanner from '../common/ConnectionBanner';
import ChatList from './ChatList';
import ChatWindow from './ChatWindow';
import TelegramDrawer from './TelegramDrawer';
import UserSearchModal from './UserSearchModal';
import GroupModal from './GroupModal';
import ProfileModal from '../profile/ProfileModal';
import CallModal from './CallModal';

export default function ChatLayout() {
  const { user, profile, contactNicknames } = useAuth();
  const { socket, joinChats, directoryUsers, emitWithQueue } = useSocket();
  const { notifyMessage } = useNotifications();

  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [userCache, setUserCache] = useState({});

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [groupModal, setGroupModal] = useState(null); // null | { chat, type }
  const [showProfile, setShowProfile] = useState(false);
  const [callState, setCallState] = useState(null);

  const activeChat = chats.find((c) => c.id === activeChatId) || null;

  const resolvedUserCache = Object.keys({ ...userCache, ...contactNicknames }).reduce(
    (acc, uid) => {
      const base = userCache[uid] || { uid };
      acc[uid] = contactNicknames[uid] ? { ...base, name: contactNicknames[uid] } : base;
      return acc;
    },
    {}
  );

  // Subscribe to user's chats
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToUserChats(user.uid, (list) => {
      setChats(list);
      joinChats(list.map((c) => c.id));
    });
    return () => unsub();
  }, [user, joinChats]);

  // Fetch missing member profiles for display
  useEffect(() => {
    const missingIds = new Set();
    chats.forEach((chat) => {
      chat.members?.forEach((uid) => {
        if (uid !== user?.uid && !userCache[uid]) {
          missingIds.add(uid);
        }
      });
    });

    if (missingIds.size === 0) return;

    Promise.all(Array.from(missingIds).map((uid) => getUserProfile(uid))).then((profiles) => {
      const updates = {};
      profiles.forEach((p) => {
        if (p) updates[p.uid] = p;
      });
      if (Object.keys(updates).length > 0) {
        setUserCache((prev) => ({ ...prev, ...updates }));
      }
    });
  }, [chats, user?.uid, userCache]);

  // Merge live WebSocket user directory into userCache for cross-browser discovery
  useEffect(() => {
    if (!directoryUsers?.length) return;
    setUserCache((prev) => {
      const next = { ...prev };
      directoryUsers.forEach((u) => {
        if (u?.uid) next[u.uid] = { ...next[u.uid], ...u };
      });
      return next;
    });
  }, [directoryUsers]);

  // Listen for incoming WebSocket 2-way real-time events & WebRTC calls
  useEffect(() => {
    if (!socket) return;

    const handleIncomingMessage = (msg) => {
      if (!msg?.chatId) return;
      syncIncomingDemoMessage(msg.chatId, msg, user?.uid);
    };

    const handleNotification = ({ chatId, message }) => {
      if (message) {
        syncIncomingDemoMessage(chatId, message, user?.uid);
      }
      const targetChat = chats.find((c) => c.id === chatId);
      if ((targetChat?.mutedBy || []).includes(user?.uid)) return;
      const sender = userCache[message.senderId]?.name || 'New message';
      notifyMessage({
        title: sender,
        body: message.text || 'Sent an attachment',
      });
    };

    const handleEdited = ({ chatId, messageId, text }) => {
      editMessage(chatId, messageId, text).catch(() => {});
    };

    const handleDeleted = ({ chatId, messageId }) => {
      deleteMessage(chatId, messageId).catch(() => {});
    };

    const handleReacted = ({ chatId, messageId, emoji, uid, action }) => {
      toggleMessageReaction(chatId, messageId, emoji, uid, action === 'remove').catch(() => {});
    };

    const handlePinned = ({ chatId, pinnedMessage }) => {
      pinChatMessage(chatId, pinnedMessage).catch(() => {});
    };

    const handleChatUpdated = (chat) => {
      syncIncomingDemoChat(chat);
      if (chat?.id) joinChats([chat.id]);
    };

    const handleChatCleared = ({ chatId }) => {
      clearChatHistory(chatId).catch(() => {});
    };

    const handleChatDeleted = ({ chatId }) => {
      deleteChatRoom(chatId).catch(() => {});
      setActiveChatId((prev) => (prev === chatId ? null : prev));
    };

    const handleIncomingCall = (incoming) => {
      setCallState({
        direction: 'incoming',
        targetUid: incoming.fromUid,
        targetName: incoming.callerName || 'Caller',
        targetPhoto: incoming.callerPhoto || '',
        callType: incoming.callType || 'audio',
        chatId: incoming.chatId,
        offer: incoming.offer,
      });
    };

    socket.on('message:new', handleIncomingMessage);
    socket.on('message:notification', handleNotification);
    socket.on('message:edited', handleEdited);
    socket.on('message:deleted', handleDeleted);
    socket.on('message:reacted', handleReacted);
    socket.on('message:pinned', handlePinned);
    socket.on('chat:updated', handleChatUpdated);
    socket.on('chat:cleared', handleChatCleared);
    socket.on('chat:deleted', handleChatDeleted);
    socket.on('call:incoming', handleIncomingCall);

    return () => {
      socket.off('message:new', handleIncomingMessage);
      socket.off('message:notification', handleNotification);
      socket.off('message:edited', handleEdited);
      socket.off('message:deleted', handleDeleted);
      socket.off('message:reacted', handleReacted);
      socket.off('message:pinned', handlePinned);
      socket.off('chat:updated', handleChatUpdated);
      socket.off('chat:cleared', handleChatCleared);
      socket.off('chat:deleted', handleChatDeleted);
      socket.off('call:incoming', handleIncomingCall);
    };
  }, [socket, chats, user?.uid, userCache, notifyMessage, joinChats]);

  const handleSelectDirectUser = async (otherUser) => {
    setUserCache((prev) => ({ ...prev, [otherUser.uid]: otherUser }));
    const chat = await createOrGetDirectChat(user.uid, otherUser.uid);
    emitWithQueue('chat:notify', { memberIds: chat.members, chat });
    setActiveChatId(chat.id);
    setShowNewChat(false);
  };

  const handleOpenSavedMessages = async () => {
    const saved = await createOrGetSavedMessages(user.uid);
    setActiveChatId(saved.id);
  };

  const handleStartCall = (targetUid, targetUser, callType) => {
    if (!targetUid) return;
    setCallState({
      direction: 'outgoing',
      targetUid,
      targetName: targetUser?.name || 'User',
      targetPhoto: targetUser?.photoURL || '',
      callType,
      chatId: activeChat?.id,
      callerName: profile?.name || user?.displayName || 'User',
      callerPhoto: profile?.photoURL || user?.photoURL || '',
    });
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <ConnectionBanner />
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <div className={`${activeChat ? 'hidden md:flex' : 'flex'} w-full md:w-auto h-full`}>
          <ChatList
            chats={chats}
            userCache={resolvedUserCache}
            activeChatId={activeChat?.id}
            onSelectChat={(c) => setActiveChatId(c.id)}
            onOpenDrawer={() => setDrawerOpen(true)}
            onOpenNewChat={() => setShowNewChat(true)}
            onOpenNewGroup={() => setGroupModal({ chat: null, type: 'group' })}
            onOpenNewChannel={() => setGroupModal({ chat: null, type: 'channel' })}
            onOpenSavedMessages={handleOpenSavedMessages}
          />
        </div>

        {/* Main Chat Area */}
        <main className={`${activeChat ? 'flex' : 'hidden md:flex'} flex-1 h-full`}>
          {activeChat ? (
            <ChatWindow
              chat={activeChat}
              allChats={chats}
              userCache={resolvedUserCache}
              onBack={() => setActiveChatId(null)}
              onManageGroup={() => setGroupModal({ chat: activeChat, type: activeChat.type })}
              onStartCall={handleStartCall}
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center tg-wallpaper p-6 text-center">
              <div className="bg-white/90 dark:bg-tg-darkSurface/90 backdrop-blur px-6 py-5 rounded-2xl shadow-sm border border-slate-200/70 dark:border-slate-800 max-w-sm">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-brand-50 dark:bg-brand-900/30 text-brand-500 flex items-center justify-center mb-3">
                  <MessageSquare className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
                  PulseChat Web
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Select a chat from the sidebar, open the menu for Saved Messages & Channels, or click the compose button.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>

      <TelegramDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onOpenSavedMessages={handleOpenSavedMessages}
        onOpenContacts={() => setShowNewChat(true)}
        onOpenNewGroup={() => setGroupModal({ chat: null, type: 'group' })}
        onOpenNewChannel={() => setGroupModal({ chat: null, type: 'channel' })}
        onOpenProfile={() => setShowProfile(true)}
      />

      {showNewChat && (
        <UserSearchModal
          onClose={() => setShowNewChat(false)}
          onSelectUser={handleSelectDirectUser}
        />
      )}

      {groupModal && (
        <GroupModal
          existingChat={groupModal.chat}
          initialType={groupModal.type}
          onClose={() => setGroupModal(null)}
          onGroupSaved={(saved) => {
            emitWithQueue('chat:notify', { memberIds: saved.members || [], chat: saved });
            setActiveChatId(saved.id);
          }}
        />
      )}

      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}

      {callState && (
        <CallModal
          callState={callState}
          socket={socket}
          onClose={() => setCallState(null)}
        />
      )}
    </div>
  );
}
