import { useState } from 'react';
import {
  X,
  Bell,
  BellOff,
  Pin,
  Users,
  ShieldBan,
  Flag,
  FileText,
  Image as ImageIcon,
  Pencil,
  Check,
} from 'lucide-react';
import Avatar from '../common/Avatar';
import { formatLastSeen } from '../../utils/formatTime';

export default function ChatInfoPanel({
  chat,
  userCache,
  currentUid,
  presenceMap,
  messages,
  isBlocked,
  onClose,
  onToggleMute,
  onTogglePin,
  onManageGroup,
  onRenameContact,
  onToggleBlock,
  onReport,
}) {
  const [tab, setTab] = useState('media');
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');

  const isDirect = chat.type === 'direct';
  const isSaved = chat.type === 'saved';
  const isGroupOrChannel = chat.type === 'group' || chat.type === 'channel';
  const otherUid = isDirect ? chat.members?.find((id) => id !== currentUid) : null;
  const otherUser = otherUid ? userCache[otherUid] : null;

  const isMuted = (chat.mutedBy || []).includes(currentUid);
  const isPinned = (chat.pinnedBy || []).includes(currentUid);

  const title = isSaved
    ? 'Saved Messages'
    : isDirect
      ? otherUser?.name || 'Direct Chat'
      : chat.name || 'Chat';
  const avatar = isDirect ? otherUser?.photoURL : chat.iconURL;

  const mediaMessages = messages.filter((m) => !m.deleted && m.type === 'image' && m.fileURL);
  const fileMessages = messages.filter((m) => !m.deleted && m.type === 'file' && m.fileURL);

  return (
    <aside className="w-80 border-l border-slate-200 dark:border-[#151e27] bg-white dark:bg-[#1d2733] text-slate-900 dark:text-white flex flex-col h-full shrink-0">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-[#151e27] bg-white dark:bg-[#222e3a] flex items-center justify-between">
        <h3 className="font-semibold text-sm">
          {chat.type === 'channel' ? 'Channel Info' : isGroupOrChannel ? 'Group Info' : 'User Info'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close info panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Profile header */}
        <div className="p-5 flex flex-col items-center text-center border-b border-slate-100 dark:border-slate-800">
          <Avatar
            src={avatar}
            name={title}
            size="lg"
            online={Boolean(otherUid && presenceMap[otherUid]?.online)}
          />
          {isDirect && editingName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onRenameContact?.(otherUid, nameInput);
                setEditingName(false);
              }}
              className="mt-3 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter contact name"
                autoFocus
                className="px-2.5 py-1 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-[#283542] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              <button
                type="submit"
                className="p-1.5 rounded-lg bg-brand-500 text-white hover:bg-brand-600"
                aria-label="Save name"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingName(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
                aria-label="Cancel"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div className="mt-3 flex items-center gap-1.5">
              <h4 className="font-semibold text-base">{title}</h4>
              {isDirect && onRenameContact && (
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(title);
                    setEditingName(true);
                  }}
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-brand-500"
                  aria-label="Edit user name"
                  title="Edit user name"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isSaved
              ? 'Your personal cloud storage'
              : isDirect
                ? presenceMap[otherUid]?.online
                  ? 'online'
                  : formatLastSeen(presenceMap[otherUid]?.lastSeen || otherUser?.lastSeen)
                : `${chat.members?.length || 0} ${chat.type === 'channel' ? 'subscribers' : 'members'}`}
          </p>
          {chat.description && (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{chat.description}</p>
          )}
          {isDirect && otherUser?.status && (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{otherUser.status}</p>
          )}
        </div>

        {/* Quick actions */}
        <div className="p-2 border-b border-slate-100 dark:border-slate-800 space-y-1">
          <button
            type="button"
            onClick={onToggleMute}
            className="w-full px-3 py-2 rounded-lg flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <span className="flex items-center gap-3">
              {isMuted ? <BellOff className="w-4 h-4 text-slate-400" /> : <Bell className="w-4 h-4 text-brand-500" />}
              {isMuted ? 'Unmute Notifications' : 'Mute Notifications'}
            </span>
          </button>

          <button
            type="button"
            onClick={onTogglePin}
            className="w-full px-3 py-2 rounded-lg flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <span className="flex items-center gap-3">
              <Pin className="w-4 h-4 text-brand-500" />
              {isPinned ? 'Unpin Chat' : 'Pin Chat to Top'}
            </span>
          </button>

          {isGroupOrChannel && (
            <button
              type="button"
              onClick={onManageGroup}
              className="w-full px-3 py-2 rounded-lg flex items-center gap-3 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <Users className="w-4 h-4 text-brand-500" />
              Manage Members & Info
            </button>
          )}

          {isDirect && (
            <>
              <button
                type="button"
                onClick={onToggleBlock}
                className="w-full px-3 py-2 rounded-lg flex items-center gap-3 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <ShieldBan className="w-4 h-4" />
                {isBlocked ? 'Unblock User' : 'Block User'}
              </button>
              <button
                type="button"
                onClick={onReport}
                className="w-full px-3 py-2 rounded-lg flex items-center gap-3 text-sm text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
              >
                <Flag className="w-4 h-4" />
                Report User
              </button>
            </>
          )}
        </div>

        {/* Tabs: Media / Files / Members */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTab('media')}
            className={`flex-1 py-2.5 border-b-2 ${
              tab === 'media'
                ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            Media ({mediaMessages.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('files')}
            className={`flex-1 py-2.5 border-b-2 ${
              tab === 'files'
                ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            Files ({fileMessages.length})
          </button>
          {isGroupOrChannel && (
            <button
              type="button"
              onClick={() => setTab('members')}
              className={`flex-1 py-2.5 border-b-2 ${
                tab === 'members'
                  ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                  : 'border-transparent text-slate-500'
              }`}
            >
              Members
            </button>
          )}
        </div>

        <div className="p-3">
          {tab === 'media' && (
            mediaMessages.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6 flex flex-col items-center gap-2">
                <ImageIcon className="w-6 h-6 opacity-50" />
                No shared photos yet
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {mediaMessages.map((m) => (
                  <a key={m.id} href={m.fileURL} target="_blank" rel="noreferrer">
                    <img
                      src={m.fileURL}
                      alt={m.fileName || 'Shared'}
                      className="w-full h-20 object-cover rounded"
                    />
                  </a>
                ))}
              </div>
            )
          )}

          {tab === 'files' && (
            fileMessages.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6 flex flex-col items-center gap-2">
                <FileText className="w-6 h-6 opacity-50" />
                No shared files yet
              </p>
            ) : (
              <div className="space-y-2">
                {fileMessages.map((m) => (
                  <a
                    key={m.id}
                    href={m.fileURL}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs hover:bg-slate-100"
                  >
                    <FileText className="w-4 h-4 text-brand-500 shrink-0" />
                    <span className="truncate">{m.fileName || 'File'}</span>
                  </a>
                ))}
              </div>
            )
          )}

          {tab === 'members' && isGroupOrChannel && (
            <div className="space-y-2">
              {(chat.members || []).map((uid) => {
                const member = userCache[uid];
                const label = uid === currentUid ? 'You' : member?.name || uid;
                return (
                  <div key={uid} className="flex items-center gap-2.5 py-1">
                    <Avatar
                      src={member?.photoURL}
                      name={label}
                      size="sm"
                      online={Boolean(presenceMap[uid]?.online)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{label}</p>
                      {uid === chat.createdBy && (
                        <p className="text-[10px] text-brand-500">Owner</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
