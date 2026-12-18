import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Search,
  Phone,
  Video,
  PanelRight,
  Pin,
  Bookmark,
  X,
  Loader2,
  Megaphone,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import {
  subscribeToLatestMessages,
  fetchOlderMessages,
  sendMessageToFirestore,
  editMessage,
  deleteMessage,
  toggleMessageReaction,
  markChatAsRead,
  pinChatMessage,
  toggleChatMute,
  toggleChatPin,
  toggleChatSharing,
  toggleChatSound,
  setChatWallpaper,
  clearChatHistory,
  deleteChatRoom,
} from '../../services/chatService';
import { uploadChatAttachment } from '../../services/storageService';
import { reportUser } from '../../services/userService';
import { formatLastSeen } from '../../utils/formatTime';
import Avatar from '../common/Avatar';
import MessageItem from './MessageItem';
import MessageInput from './MessageInput';
import ChatInfoPanel from './ChatInfoPanel';
import ForwardModal from './ForwardModal';
import ChatHeaderMenu from './ChatHeaderMenu';
import WallpaperModal, { WALLPAPER_PRESETS } from './WallpaperModal';

export default function ChatWindow({
  chat,
  allChats,
  userCache,
  onBack,
  onManageGroup,
  onStartCall,
}) {
  const { user, profile, blockedUsers, toggleBlock, renameContact } = useAuth();
  const { presenceMap, typingByChat, emitWithQueue, emitTyping } = useSocket();

  const [messages, setMessages] = useState([]);
  const [olderMessages, setOlderMessages] = useState([]);
  const [oldestDoc, setOldestDoc] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [replyTo, setReplyTo] = useState(null);
  const [forwardMsg, setForwardMsg] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const [showWallpaper, setShowWallpaper] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const bottomRef = useRef(null);

  const isSaved = chat.type === 'saved';
  const isChannel = chat.type === 'channel';
  const isGroup = chat.type === 'group';
  const isDirect = chat.type === 'direct';

  const otherUid = isDirect ? chat.members?.find((id) => id !== user.uid) : null;
  const otherUser = otherUid ? userCache[otherUid] : null;
  const isBlocked = otherUid ? blockedUsers.includes(otherUid) : false;
  const isChannelReadOnly = isChannel && chat.createdBy !== user.uid;

  const title = isSaved
    ? 'Saved Messages'
    : isGroup || isChannel
      ? chat.name || 'Chat'
      : otherUser?.name || 'Direct Chat';
  const avatar = isDirect ? otherUser?.photoURL : chat.iconURL;
  const otherPresence = otherUid ? presenceMap[otherUid] : null;
  const typingNames = Object.values(typingByChat[chat.id] || {});

  useEffect(() => {
    setOlderMessages([]);
    setOldestDoc(null);
    setHasMore(false);
    setReplyTo(null);

    const unsub = subscribeToLatestMessages(chat.id, ({ messages: latest, oldestDoc: cursor, hasMore: more }) => {
      setMessages(latest);
      setOldestDoc((prev) => prev || cursor);
      setHasMore((prev) => (olderMessages.length > 0 ? prev : more));

      const unreadIds = latest
        .filter((m) => m.senderId !== user.uid && !(m.readBy || []).includes(user.uid))
        .map((m) => m.id);
      if (unreadIds.length > 0 || (chat.unreadCounts?.[user.uid] || 0) > 0) {
        markChatAsRead(chat.id, user.uid, unreadIds);
        emitWithQueue('message:read', { chatId: chat.id, messageIds: unreadIds });
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.id, user.uid]);

  const allMessages = [...olderMessages, ...messages];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, chat.id]);

  const handleLoadOlder = async () => {
    if (!hasMore || loadingOlder || !oldestDoc) return;
    setLoadingOlder(true);
    try {
      const res = await fetchOlderMessages(chat.id, oldestDoc);
      setOlderMessages((prev) => [...res.messages, ...prev]);
      setOldestDoc(res.oldestDoc);
      setHasMore(res.hasMore);
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleScroll = (e) => {
    if (e.currentTarget.scrollTop < 40 && hasMore && !loadingOlder) {
      handleLoadOlder();
    }
  };

  const handleSendText = async (text) => {
    const replyPayload = replyTo
      ? {
          id: replyTo.id,
          senderName:
            replyTo.senderId === user.uid
              ? 'You'
              : userCache[replyTo.senderId]?.name || 'User',
          text: replyTo.text || 'Attachment',
        }
      : null;
    setReplyTo(null);

    const saved = await sendMessageToFirestore({
      chatId: chat.id,
      senderId: user.uid,
      text,
      type: 'text',
      replyTo: replyPayload,
      memberIds: chat.members || [],
    });

    emitWithQueue('message:send', {
      ...saved,
      chatId: chat.id,
      recipientIds: chat.members || [],
    });
  };

  const handleSendFile = async (file, customName, forcedType) => {
    setUploadError('');
    try {
      const { url, fileName } = await uploadChatAttachment(chat.id, file, customName);
      const type =
        forcedType ||
        (file.type?.startsWith('image/')
          ? 'image'
          : file.type?.startsWith('audio/')
            ? 'audio'
            : 'file');

      const saved = await sendMessageToFirestore({
        chatId: chat.id,
        senderId: user.uid,
        type,
        fileURL: url,
        fileName,
        memberIds: chat.members || [],
      });

      emitWithQueue('message:send', {
        ...saved,
        chatId: chat.id,
        recipientIds: chat.members || [],
      });
    } catch (err) {
      setUploadError(err.message || 'File upload failed.');
    }
  };

  const handleForwardTo = async (targetChat) => {
    if (!forwardMsg) return;
    const fromName =
      forwardMsg.senderId === user.uid
        ? profile?.name || user?.displayName || 'You'
        : userCache[forwardMsg.senderId]?.name || 'User';

    const saved = await sendMessageToFirestore({
      chatId: targetChat.id,
      senderId: user.uid,
      text: forwardMsg.text || '',
      type: forwardMsg.type || 'text',
      fileURL: forwardMsg.fileURL || '',
      fileName: forwardMsg.fileName || '',
      forwardedFrom: fromName,
      memberIds: targetChat.members || [user.uid],
    });

    emitWithQueue('message:send', {
      ...saved,
      chatId: targetChat.id,
      recipientIds: targetChat.members || [],
    });
    setForwardMsg(null);
  };

  const handlePinMessage = async (msg) => {
    const pinned = await pinChatMessage(chat.id, msg);
    emitWithQueue('message:pin', { chatId: chat.id, pinnedMessage: pinned });
  };

  const handleReport = async () => {
    if (!otherUid) return;
    await reportUser(user.uid, otherUid, 'Reported from direct chat');
    window.alert('User has been reported.');
  };

  const handleExportHistory = () => {
    const exportData = allMessages.map((m) => ({
      id: m.id,
      sender: m.senderId === user.uid ? 'You' : userCache[m.senderId]?.name || m.senderId,
      type: m.type,
      text: m.deleted ? '[Deleted]' : m.text,
      createdAt: m.createdAt,
    }));
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9_-]/gi, '_')}_history.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearHistory = async () => {
    if (!window.confirm('Clear all messages in this chat?')) return;
    await clearChatHistory(chat.id);
    setOlderMessages([]);
    setMessages([]);
    emitWithQueue('chat:clear', { chatId: chat.id });
  };

  const handleDeleteChat = async () => {
    if (!window.confirm(`Delete "${title}"?`)) return;
    await deleteChatRoom(chat.id);
    emitWithQueue('chat:delete', { chatId: chat.id, memberIds: chat.members || [] });
    onBack();
  };

  const activeWallpaper = WALLPAPER_PRESETS.find((w) => w.id === chat.wallpaper);
  const wallpaperClass =
    activeWallpaper && activeWallpaper.id !== 'default'
      ? activeWallpaper.preview
      : 'tg-wallpaper';

  const displayedMessages = searchTerm.trim()
    ? allMessages.filter((m) => m.text?.toLowerCase().includes(searchTerm.trim().toLowerCase()))
    : allMessages;

  return (
    <div className="flex-1 flex h-full overflow-hidden">
      <section className="flex-1 flex flex-col h-full min-w-0">
        {/* Telegram Header */}
        <header className="px-4 py-2.5 border-b border-slate-200 dark:border-[#151e27] bg-white dark:bg-[#222e3a] text-slate-900 dark:text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="md:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Back to chats"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setShowInfo((s) => !s)}
              className="flex items-center gap-3 min-w-0 text-left hover:opacity-90"
            >
              {isSaved ? (
                <div className="w-10 h-10 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0">
                  <Bookmark className="w-5 h-5" />
                </div>
              ) : (
                <Avatar src={avatar} name={title} online={Boolean(otherPresence?.online)} />
              )}

              <div className="min-w-0">
                <h2 className="font-semibold text-sm truncate flex items-center gap-1.5">
                  {isChannel && <Megaphone className="w-3.5 h-3.5 text-brand-500 shrink-0" />}
                  <span className="truncate">{title}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {typingNames.length > 0 ? (
                    <span className="text-brand-500 font-medium">
                      {typingNames.join(', ')} {typingNames.length > 1 ? 'are' : 'is'} typing...
                    </span>
                  ) : isSaved ? (
                    'Cloud storage'
                  ) : isChannel ? (
                    `${chat.members?.length || 0} subscribers`
                  ) : isGroup ? (
                    `${chat.members?.length || 0} members`
                  ) : otherPresence?.online ? (
                    <span className="text-brand-500">online</span>
                  ) : (
                    formatLastSeen(otherPresence?.lastSeen || otherUser?.lastSeen)
                  )}
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-1">
            {isDirect && (
              <>
                <button
                  type="button"
                  onClick={() => onStartCall(otherUid, otherUser, 'audio')}
                  className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                  aria-label="Voice call"
                  title="Voice call"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onStartCall(otherUid, otherUser, 'video')}
                  className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                  aria-label="Video call"
                  title="Video call"
                >
                  <Video className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen((s) => !s)}
              className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="Search messages"
              title="Search in chat"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowInfo((s) => !s)}
              className={`p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 ${
                showInfo ? 'text-brand-500 bg-brand-50 dark:bg-brand-900/30' : 'text-slate-600 dark:text-slate-300'
              }`}
              aria-label="Toggle chat info"
              title="Chat info"
            >
              <PanelRight className="w-4 h-4" />
            </button>

            <ChatHeaderMenu
              isDirect={isDirect}
              isMuted={(chat.mutedBy || []).includes(user.uid)}
              soundDisabled={Boolean(chat.soundDisabled)}
              sharingDisabled={Boolean(chat.sharingDisabled)}
              onSelectTone={() => window.alert('Default PulseChat notification tone is active.')}
              onToggleSound={() => toggleChatSound(chat.id, !chat.soundDisabled)}
              onMuteFor={() => toggleChatMute(chat.id, user.uid, true)}
              onToggleMuteForever={() =>
                toggleChatMute(chat.id, user.uid, !(chat.mutedBy || []).includes(user.uid))
              }
              onViewProfile={() => setShowInfo(true)}
              onEditName={() => {
                if (!otherUid) return;
                const next = window.prompt('Edit user name:', title);
                if (next !== null) renameContact(otherUid, next);
              }}
              onOpenWallpaper={() => setShowWallpaper(true)}
              onToggleSharing={() => toggleChatSharing(chat.id, !chat.sharingDisabled)}
              onExportHistory={handleExportHistory}
              onClearHistory={handleClearHistory}
              onDeleteChat={handleDeleteChat}
            />
          </div>
        </header>

        {/* Pinned Message Banner (Telegram style) */}
        {chat.pinnedMessage && (
          <div className="px-4 py-1.5 bg-white/95 dark:bg-[#1d2733] border-b border-slate-200 dark:border-[#151e27] flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 border-l-2 border-brand-500 pl-2">
              <Pin className="w-3.5 h-3.5 text-brand-500 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold text-brand-600 dark:text-brand-400">Pinned Message</p>
                <p className="truncate text-slate-600 dark:text-slate-300">
                  {chat.pinnedMessage.text}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handlePinMessage(null)}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              aria-label="Unpin message"
              title="Unpin"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* In-chat message search bar */}
        {searchOpen && (
          <div className="px-4 py-2 bg-white dark:bg-[#222e3a] border-b border-slate-200 dark:border-[#151e27] flex items-center gap-2 text-slate-900 dark:text-white">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search messages in this chat..."
              autoFocus
              className="flex-1 text-sm bg-transparent focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSearchOpen(false);
              }}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {uploadError && (
          <div className="px-4 py-2 bg-red-50 dark:bg-red-950/50 text-red-600 text-xs flex justify-between">
            <span>{uploadError}</span>
            <button type="button" onClick={() => setUploadError('')}>
              Dismiss
            </button>
          </div>
        )}

        {/* Messages area with Telegram wallpaper */}
        <div
          onScroll={handleScroll}
          className={`flex-1 overflow-y-auto px-4 py-4 ${wallpaperClass}`}
        >
          {hasMore && (
            <div className="flex justify-center mb-4">
              <button
                type="button"
                onClick={handleLoadOlder}
                disabled={loadingOlder}
                className="text-xs px-3 py-1.5 rounded-full bg-white/90 dark:bg-tg-darkSurface border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 shadow-sm"
              >
                {loadingOlder && <Loader2 className="w-3 h-3 animate-spin" />}
                {loadingOlder ? 'Loading...' : 'Load older messages'}
              </button>
            </div>
          )}

          {displayedMessages.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <div className="px-4 py-2 rounded-full bg-black/25 text-white text-xs">
                {searchTerm ? 'No matching messages found.' : 'No messages here yet...'}
              </div>
            </div>
          ) : (
            displayedMessages.map((msg) => (
              <MessageItem
                key={msg.id}
                message={msg}
                isOwn={msg.senderId === user.uid}
                senderName={isGroup ? userCache[msg.senderId]?.name : undefined}
                currentUid={user.uid}
                memberCount={chat.members?.length || 2}
                sharingDisabled={Boolean(chat.sharingDisabled)}
                onReply={(m) => setReplyTo(m)}
                onForward={(m) => setForwardMsg(m)}
                onPin={(m) => handlePinMessage(m)}
                onEdit={async (id, newText) => {
                  await editMessage(chat.id, id, newText);
                  emitWithQueue('message:edit', { chatId: chat.id, messageId: id, text: newText });
                }}
                onDelete={async (id) => {
                  await deleteMessage(chat.id, id);
                  emitWithQueue('message:delete', { chatId: chat.id, messageId: id });
                }}
                onReact={async (id, emoji, hasReacted) => {
                  await toggleMessageReaction(chat.id, id, emoji, user.uid, hasReacted);
                  emitWithQueue('message:reaction', {
                    chatId: chat.id,
                    messageId: id,
                    emoji,
                    action: hasReacted ? 'remove' : 'add',
                  });
                }}
              />
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input or Channel read-only notice */}
        {isChannelReadOnly ? (
          <div className="p-3 bg-white dark:bg-tg-darkSurface border-t border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
            Broadcast channel — only channel admins can post messages.
          </div>
        ) : (
          <MessageInput
            disabled={isBlocked}
            replyTo={
              replyTo
                ? {
                    ...replyTo,
                    senderName:
                      replyTo.senderId === user.uid
                        ? 'You'
                        : userCache[replyTo.senderId]?.name || 'User',
                  }
                : null
            }
            onCancelReply={() => setReplyTo(null)}
            onSendText={handleSendText}
            onSendFile={handleSendFile}
            onTyping={(isTyping) =>
              emitTyping(chat.id, isTyping, profile?.name || user?.displayName || 'User')
            }
          />
        )}
      </section>

      {showInfo && (
        <ChatInfoPanel
          chat={chat}
          userCache={userCache}
          currentUid={user.uid}
          presenceMap={presenceMap}
          messages={allMessages}
          isBlocked={isBlocked}
          onClose={() => setShowInfo(false)}
          onToggleMute={() =>
            toggleChatMute(chat.id, user.uid, !(chat.mutedBy || []).includes(user.uid))
          }
          onTogglePin={() =>
            toggleChatPin(chat.id, user.uid, !(chat.pinnedBy || []).includes(user.uid))
          }
          onManageGroup={onManageGroup}
          onRenameContact={renameContact}
          onToggleBlock={() => toggleBlock(otherUid)}
          onReport={handleReport}
        />
      )}

      {forwardMsg && (
        <ForwardModal
          chats={allChats}
          userCache={userCache}
          currentUid={user.uid}
          onClose={() => setForwardMsg(null)}
          onForwardTo={handleForwardTo}
        />
      )}

      {showWallpaper && (
        <WallpaperModal
          currentWallpaper={chat.wallpaper || 'default'}
          onSelect={(wp) => setChatWallpaper(chat.id, wp)}
          onClose={() => setShowWallpaper(false)}
        />
      )}
    </div>
  );
}
