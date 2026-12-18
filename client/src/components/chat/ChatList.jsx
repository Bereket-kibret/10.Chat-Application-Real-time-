import { useState, useRef, useEffect } from 'react';
import {
  Search,
  Menu,
  Pin,
  VolumeX,
  Bookmark,
  Megaphone,
  Users,
  SquarePen,
  LayoutGrid,
  User,
  Folder,
  MoreVertical,
  Columns2,
  Check,
  CheckCheck,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { formatChatTimestamp } from '../../utils/formatTime';
import Avatar from '../common/Avatar';

const FOLDERS = [
  { id: 'all', label: 'All Chats', icon: LayoutGrid },
  { id: 'personal', label: 'Personal', icon: User },
  { id: 'groups', label: 'Groups', icon: Users },
  { id: 'channels', label: 'Channels', icon: Megaphone },
  { id: 'unread', label: 'Unread', icon: Folder },
];

export default function ChatList({
  chats,
  userCache,
  activeChatId,
  onSelectChat,
  onOpenDrawer,
  onOpenNewChat,
  onOpenNewGroup,
  onOpenNewChannel,
  onOpenSavedMessages,
}) {
  const { user } = useAuth();
  const { presenceMap, typingByChat } = useSocket();
  const navigate = useNavigate();

  const [filter, setFilter] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [folder, setFolder] = useState('all');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const activeFolderObj = FOLDERS.find((f) => f.id === folder) || FOLDERS[0];

  const getFolderCount = (folderId) => {
    if (folderId === 'all') return chats.length;
    if (folderId === 'unread') {
      return chats.filter((c) => (c.unreadCounts?.[user.uid] || 0) > 0).length;
    }
    if (folderId === 'personal') {
      return chats.filter((c) => c.type === 'direct' || c.type === 'saved').length;
    }
    if (folderId === 'groups') return chats.filter((c) => c.type === 'group').length;
    if (folderId === 'channels') return chats.filter((c) => c.type === 'channel').length;
    return 0;
  };

  const getChatDisplay = (chat) => {
    if (chat.type === 'saved') {
      return { title: 'Saved Messages', avatar: '', online: false, isSaved: true };
    }
    if (chat.type === 'group' || chat.type === 'channel') {
      return {
        title: chat.name || (chat.type === 'channel' ? 'Channel' : 'Group Chat'),
        avatar: chat.iconURL,
        online: false,
      };
    }
    const otherUid = chat.members?.find((id) => id !== user.uid);
    const otherUser = userCache[otherUid];
    return {
      title: otherUser?.name || 'Direct Chat',
      avatar: otherUser?.photoURL || '',
      online: Boolean(presenceMap[otherUid]?.online),
    };
  };

  const filteredChats = chats
    .filter((chat) => {
      if (folder === 'unread' && (chat.unreadCounts?.[user.uid] || 0) === 0) return false;
      if (folder === 'personal' && chat.type !== 'direct' && chat.type !== 'saved') return false;
      if (folder === 'groups' && chat.type !== 'group') return false;
      if (folder === 'channels' && chat.type !== 'channel') return false;

      const { title } = getChatDisplay(chat);
      return title.toLowerCase().includes(filter.trim().toLowerCase());
    })
    .sort((a, b) => {
      const aPinned = (a.pinnedBy || []).includes(user.uid) ? 1 : 0;
      const bPinned = (b.pinnedBy || []).includes(user.uid) ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

  return (
    <aside className="w-full md:w-80 lg:w-96 border-r border-slate-200 dark:border-[#151e27] flex flex-col bg-white dark:bg-[#1d2733] h-full relative">
      {/* Telegram / Plus Dark Top App Bar */}
      <div className="px-3 py-2.5 bg-white dark:bg-[#222e3a] border-b border-slate-200 dark:border-[#151e27] flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenDrawer}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-white shrink-0"
            aria-label="Open menu"
            title="Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white truncate">
            {activeFolderObj.label}
          </h1>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((s) => !s);
              if (searchOpen) setFilter('');
            }}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-200"
            aria-label="Search chats"
            title="Search"
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/split')}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-200"
            aria-label="2-User Split View"
            title="2-User Split View"
          >
            <Columns2 className="w-5 h-5" />
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((s) => !s)}
              className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-200"
              aria-label="Sidebar options"
              title="More"
            >
              <MoreVertical className="w-5 h-5" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1 w-48 z-40 rounded-xl bg-white dark:bg-tg-darkElevated border border-slate-200 dark:border-slate-700/80 shadow-2xl py-1.5 text-sm text-slate-800 dark:text-white">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenNewChat();
                  }}
                  className="w-full px-4 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  New Direct Chat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenNewGroup?.();
                  }}
                  className="w-full px-4 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  New Group
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenNewChannel?.();
                  }}
                  className="w-full px-4 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  New Channel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenSavedMessages?.();
                  }}
                  className="w-full px-4 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  Saved Messages
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Search Input */}
      {searchOpen && (
        <div className="px-3 py-2 bg-white dark:bg-[#222e3a] border-b border-slate-200 dark:border-[#151e27] flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search chats..."
              autoFocus
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-full bg-slate-100 dark:bg-[#283542] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setFilter('');
              setSearchOpen(false);
            }}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Icon Folder Pill Bar (Telegram / Plus style) */}
      <div className="px-2.5 py-2 bg-white dark:bg-[#222e3a] border-b border-slate-200 dark:border-[#151e27]">
        <div className="flex items-center justify-around bg-slate-100 dark:bg-[#283542] rounded-full px-2 py-1.5">
          {FOLDERS.map((tab) => {
            const Icon = tab.icon;
            const active = folder === tab.id;
            const count = getFolderCount(tab.id);

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFolder(tab.id)}
                title={tab.label}
                aria-label={tab.label}
                className={`relative p-2 rounded-full transition-colors ${
                  active
                    ? 'bg-brand-500/20 text-brand-500'
                    : 'text-slate-500 dark:text-tg-darkMuted hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                {count > 0 && (
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center ${
                      active
                        ? 'bg-brand-500 text-white'
                        : 'bg-brand-500 text-white'
                    }`}
                  >
                    {count > 99 ? '99+' : count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-tg-darkDivider">
        {filteredChats.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-tg-darkMuted">
            No chats in {activeFolderObj.label} yet.
          </div>
        ) : (
          filteredChats.map((chat) => {
            const { title, avatar, online, isSaved } = getChatDisplay(chat);
            const unread = chat.unreadCounts?.[user.uid] || 0;
            const typingNames = Object.values(typingByChat[chat.id] || {});
            const isActive = chat.id === activeChatId;
            const isPinned = (chat.pinnedBy || []).includes(user.uid);
            const isMuted = (chat.mutedBy || []).includes(user.uid);
            const isOwnLastMsg = chat.lastMessage?.senderId === user.uid;

            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => onSelectChat(chat)}
                className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors ${
                  isActive
                    ? 'bg-brand-600/25 dark:bg-tg-darkElevated'
                    : 'text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                {isSaved ? (
                  <div className="w-11 h-11 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0">
                    <Bookmark className="w-5 h-5" />
                  </div>
                ) : (
                  <Avatar src={avatar} name={title} online={online} />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[15px] text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                      {chat.type === 'channel' && (
                        <Megaphone className="w-3.5 h-3.5 shrink-0 text-brand-500" />
                      )}
                      {chat.type === 'group' && (
                        <Users className="w-3.5 h-3.5 shrink-0 text-brand-500" />
                      )}
                      <span className="truncate">{title}</span>
                      {isMuted && (
                        <VolumeX className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-tg-darkMuted" />
                      )}
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      {isOwnLastMsg && chat.lastMessage && (
                        <CheckCheck className="w-3.5 h-3.5 text-brand-500" />
                      )}
                      {!isOwnLastMsg && chat.lastMessage && (
                        <Check className="w-3.5 h-3.5 text-brand-500 hidden" />
                      )}
                      <span className="text-[11px] text-slate-400 dark:text-tg-darkMuted">
                        {formatChatTimestamp(chat.lastMessage?.createdAt || chat.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    {typingNames.length > 0 ? (
                      <span className="text-xs font-medium text-brand-500 truncate">
                        {typingNames[0]} is typing...
                      </span>
                    ) : (
                      <span className="text-[13px] text-slate-500 dark:text-tg-darkMuted truncate">
                        {chat.lastMessage?.text || 'No messages yet'}
                      </span>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      {isPinned && unread === 0 && (
                        <Pin className="w-3.5 h-3.5 text-slate-400 dark:text-tg-darkMuted" />
                      )}
                      {unread > 0 && (
                        <span
                          className={`px-1.5 py-0.5 text-[11px] font-semibold rounded-full ${
                            isMuted
                              ? 'bg-slate-500 text-white'
                              : 'bg-brand-500 text-white'
                          }`}
                        >
                          {unread > 99 ? '99+' : unread}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Floating New Chat button */}
      <button
        type="button"
        onClick={onOpenNewChat}
        className="absolute bottom-4 right-4 w-12 h-12 rounded-full bg-brand-500 hover:bg-brand-600 text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105"
        aria-label="New message"
        title="New message"
      >
        <SquarePen className="w-5 h-5" />
      </button>
    </aside>
  );
}
