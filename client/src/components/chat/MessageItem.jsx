import { useState, useEffect, useRef } from 'react';
import {
  Check,
  CheckCheck,
  Reply,
  Forward,
  Pin,
  Pencil,
  Trash2,
  Smile,
  FileText,
  Download,
  Copy,
  MoreVertical,
} from 'lucide-react';
import { formatMessageTime } from '../../utils/formatTime';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

export default function MessageItem({
  message,
  isOwn,
  senderName,
  currentUid,
  memberCount,
  sharingDisabled = false,
  onReply,
  onForward,
  onPin,
  onEdit,
  onDelete,
  onReact,
}) {
  const [showActions, setShowActions] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [contextMenu, setContextMenu] = useState(null); // { x, y } | null
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(message.text || '');
  const contextRef = useRef(null);

  useEffect(() => {
    if (!contextMenu) return;
    const close = (e) => {
      if (contextRef.current && !contextRef.current.contains(e.target)) {
        setContextMenu(null);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [contextMenu]);

  const handleContextMenu = (e) => {
    if (message.deleted) return;
    e.preventDefault();
    const x = Math.min(e.clientX, window.innerWidth - 220);
    const y = Math.min(e.clientY, window.innerHeight - 280);
    setContextMenu({ x, y });
  };

  const handleCopyText = () => {
    if (sharingDisabled || !message.text) return;
    navigator.clipboard?.writeText(message.text).catch(() => {});
    setContextMenu(null);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editText.trim()) return;
    onEdit(message.id, editText.trim());
    setEditing(false);
  };

  // Delivery status: sent (1 check), delivered (2 gray checks), read (2 green/blue checks)
  const readCount = message.readBy?.length || 0;
  const deliveredCount = message.deliveredTo?.length || 0;
  const isRead = readCount > 1 && readCount >= Math.min(memberCount, 2);
  const isDelivered = deliveredCount > 1;

  const reactionEntries = Object.entries(message.reactions || {}).filter(
    ([, uids]) => Array.isArray(uids) && uids.length > 0
  );

  return (
    <div
      className={`group flex flex-col ${isOwn ? 'items-end' : 'items-start'} mb-3`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => {
        setShowActions(false);
        setShowReactions(false);
      }}
    >
      {!isOwn && senderName && (
        <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2 mb-0.5">
          {senderName}
        </span>
      )}

      <div
        className="relative max-w-[80%] sm:max-w-[68%] flex items-end gap-1.5"
        onContextMenu={handleContextMenu}
      >
        {/* Action bar (left of own message, right of incoming message) */}
        {showActions && !message.deleted && (
          <div
            className={`flex items-center gap-0.5 bg-white dark:bg-tg-darkElevated text-slate-700 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg px-1 py-0.5 shadow-sm ${
              isOwn ? 'order-first' : 'order-last'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowReactions((s) => !s)}
              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
              aria-label="React"
              title="React"
            >
              <Smile className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onReply(message)}
              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
              aria-label="Reply"
              title="Reply"
            >
              <Reply className="w-3.5 h-3.5" />
            </button>
            {onForward && !sharingDisabled && (
              <button
                type="button"
                onClick={() => onForward(message)}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
                aria-label="Forward"
                title="Forward"
              >
                <Forward className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setContextMenu({
                  x: Math.min(rect.left, window.innerWidth - 220),
                  y: Math.min(rect.bottom + 6, window.innerHeight - 280),
                });
              }}
              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
              aria-label="Message actions"
              title="More actions"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
            {onPin && (
              <button
                type="button"
                onClick={() => onPin(message)}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
                aria-label="Pin message"
                title="Pin message"
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
            )}
            {isOwn && message.type === 'text' && (
              <button
                type="button"
                onClick={() => {
                  setEditText(message.text);
                  setEditing(true);
                }}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
                aria-label="Edit message"
                title="Edit"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {isOwn && (
              <button
                type="button"
                onClick={() => onDelete(message.id)}
                className="p-1 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-500 rounded"
                aria-label="Delete message"
                title="Delete"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Quick Reaction Popover */}
        {showReactions && (
          <div
            className={`absolute -top-9 ${
              isOwn ? 'right-0' : 'left-0'
            } z-20 flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full px-2 py-1 shadow-md`}
          >
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  const hasReacted = (message.reactions?.[emoji] || []).includes(currentUid);
                  onReact(message.id, emoji, hasReacted);
                  setShowReactions(false);
                }}
                className="hover:scale-125 transition-transform text-sm"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Bubble */}
        <div
          className={`rounded-2xl px-3.5 py-2 shadow-sm text-sm break-words ${
            message.deleted
              ? 'bg-slate-100 dark:bg-slate-800/70 text-slate-400 italic'
              : isOwn
                ? 'bg-tg-lightBubbleOut dark:bg-tg-darkBubbleOut text-slate-900 dark:text-white rounded-br-sm'
                : 'bg-white dark:bg-tg-darkBubbleIn text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/60 rounded-bl-sm'
          }`}
        >
          {/* Forwarded attribution */}
          {message.forwardedFrom && !message.deleted && (
            <p className="text-[11px] font-medium text-brand-600 dark:text-brand-400 mb-1">
              Forwarded from {message.forwardedFrom}
            </p>
          )}

          {/* Reply preview */}
          {message.replyTo && !message.deleted && (
            <div className="mb-1.5 pl-2 border-l-2 border-brand-500 bg-black/5 dark:bg-white/5 text-xs rounded py-0.5 text-slate-700 dark:text-slate-200">
              <p className="font-semibold text-brand-600 dark:text-brand-400">
                {message.replyTo.senderName}
              </p>
              <p className="truncate max-w-[220px]">{message.replyTo.text}</p>
            </div>
          )}

          {message.deleted ? (
            <span>This message was deleted</span>
          ) : editing ? (
            <form onSubmit={handleSaveEdit} className="flex items-center gap-2">
              <input
                type="text"
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                autoFocus
                className="px-2 py-1 rounded text-slate-900 bg-white text-sm focus:outline-none"
              />
              <button type="submit" className="text-xs underline">
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-xs opacity-80"
              >
                Cancel
              </button>
            </form>
          ) : (
            <>
              {message.type === 'image' && message.fileURL && (
                <a href={message.fileURL} target="_blank" rel="noreferrer" className="block mb-1">
                  <img
                    src={message.fileURL}
                    alt={message.fileName || 'Shared image'}
                    className="max-h-64 rounded-lg object-cover"
                  />
                </a>
              )}

              {message.type === 'audio' && message.fileURL && (
                <audio controls src={message.fileURL} className="max-w-[240px] h-9 mb-1" />
              )}

              {message.type === 'file' && message.fileURL && (
                <a
                  href={message.fileURL}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-center gap-2 p-2 rounded-lg mb-1 ${
                    isOwn ? 'bg-black/15' : 'bg-slate-100 dark:bg-slate-700'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate max-w-[180px] underline">
                    {message.fileName || 'Download file'}
                  </span>
                  <Download className="w-3.5 h-3.5 shrink-0" />
                </a>
              )}

              {message.text && <p className="whitespace-pre-wrap">{message.text}</p>}
            </>
          )}

          {/* Timestamp & Delivery Ticks */}
          <div
            className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
              isOwn ? 'text-slate-600 dark:text-slate-200/80' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {message.edited && !message.deleted && <span>edited</span>}
            <span>{formatMessageTime(message.createdAt)}</span>
            {isOwn && !message.deleted && (
              <span title={isRead ? 'Read' : isDelivered ? 'Delivered' : 'Sent'}>
                {isRead ? (
                  <CheckCheck className="w-3.5 h-3.5 text-brand-500" />
                ) : isDelivered ? (
                  <CheckCheck className="w-3.5 h-3.5" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Reactions bar */}
      {reactionEntries.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1 mx-2">
          {reactionEntries.map(([emoji, uids]) => {
            const reacted = uids.includes(currentUid);
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(message.id, emoji, reacted)}
                className={`text-xs px-1.5 py-0.5 rounded-full border ${
                  reacted
                    ? 'bg-brand-50 dark:bg-brand-900/40 border-brand-500'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              >
                {emoji} {uids.length}
              </button>
            );
          })}
        </div>
      )}

      {/* Right-click / Message Actions Context Menu */}
      {contextMenu && !message.deleted && (
        <div
          ref={contextRef}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-52 rounded-xl bg-white dark:bg-tg-darkElevated border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 text-sm text-slate-800 dark:text-slate-100"
        >
          {/* Quick reactions */}
          <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-700/70 mb-1">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  const hasReacted = (message.reactions?.[emoji] || []).includes(currentUid);
                  onReact(message.id, emoji, hasReacted);
                  setContextMenu(null);
                }}
                className="hover:scale-125 transition-transform text-base"
              >
                {emoji}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onReply(message);
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
          >
            <Reply className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Reply</span>
          </button>

          {message.text && !sharingDisabled && (
            <button
              type="button"
              onClick={handleCopyText}
              className="w-full px-3.5 py-1.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
            >
              <Copy className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span>Copy Text</span>
            </button>
          )}

          {onForward && !sharingDisabled && (
            <button
              type="button"
              onClick={() => {
                onForward(message);
                setContextMenu(null);
              }}
              className="w-full px-3.5 py-1.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
            >
              <Forward className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span>Forward</span>
            </button>
          )}

          {onPin && (
            <button
              type="button"
              onClick={() => {
                onPin(message);
                setContextMenu(null);
              }}
              className="w-full px-3.5 py-1.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
            >
              <Pin className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span>Pin Message</span>
            </button>
          )}

          {isOwn && message.type === 'text' && (
            <button
              type="button"
              onClick={() => {
                setEditText(message.text);
                setEditing(true);
                setContextMenu(null);
              }}
              className="w-full px-3.5 py-1.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
            >
              <Pencil className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span>Edit</span>
            </button>
          )}

          {isOwn && (
            <button
              type="button"
              onClick={() => {
                onDelete(message.id);
                setContextMenu(null);
              }}
              className="w-full px-3.5 py-1.5 flex items-center gap-3 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-500 text-left"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
