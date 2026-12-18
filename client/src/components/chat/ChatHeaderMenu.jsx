import { useState, useRef, useEffect } from 'react';
import {
  MoreVertical,
  BellOff,
  Bell,
  ChevronRight,
  Music,
  VolumeX,
  Volume2,
  Clock,
  UserCircle,
  Paintbrush,
  Share2,
  Download,
  Eraser,
  Trash2,
  Pencil,
} from 'lucide-react';

export default function ChatHeaderMenu({
  isDirect = false,
  isMuted,
  soundDisabled,
  sharingDisabled,
  onSelectTone,
  onToggleSound,
  onMuteFor,
  onToggleMuteForever,
  onViewProfile,
  onEditName,
  onOpenWallpaper,
  onToggleSharing,
  onExportHistory,
  onClearHistory,
  onDeleteChat,
}) {
  const [open, setOpen] = useState(false);
  const [muteSubOpen, setMuteSubOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
        setMuteSubOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const closeAll = () => {
    setOpen(false);
    setMuteSubOpen(false);
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((s) => !s);
          setMuteSubOpen(false);
        }}
        className={`p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 ${
          open
            ? 'bg-slate-100 dark:bg-slate-800 text-brand-500'
            : 'text-slate-600 dark:text-slate-300'
        }`}
        aria-label="Chat options"
        title="More options"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 z-40 rounded-xl bg-white dark:bg-tg-darkElevated border border-slate-200 dark:border-slate-700/80 shadow-2xl py-1.5 text-sm text-slate-800 dark:text-slate-100">
          {/* Mute notifications with cascading submenu */}
          <div
            className="relative"
            onMouseEnter={() => setMuteSubOpen(true)}
            onMouseLeave={() => setMuteSubOpen(false)}
          >
            <button
              type="button"
              onClick={() => setMuteSubOpen((s) => !s)}
              className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors"
            >
              <span className="flex items-center gap-3">
                {isMuted ? (
                  <Bell className="w-4 h-4 text-brand-500" />
                ) : (
                  <BellOff className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                )}
                <span>{isMuted ? 'Unmute notifications' : 'Mute notifications'}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>

            {muteSubOpen && (
              <div className="absolute right-full top-0 mr-1 w-48 rounded-xl bg-white dark:bg-tg-darkElevated border border-slate-200 dark:border-slate-700/80 shadow-2xl py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTone();
                    closeAll();
                  }}
                  className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
                >
                  <Music className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <span>Select tone</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleSound();
                    closeAll();
                  }}
                  className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
                >
                  {soundDisabled ? (
                    <Volume2 className="w-4 h-4 text-brand-500" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  )}
                  <span>{soundDisabled ? 'Enable sound' : 'Disable sound'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onMuteFor();
                    closeAll();
                  }}
                  className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
                >
                  <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <span>Mute for 8 hours</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleMuteForever();
                    closeAll();
                  }}
                  className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-500 text-left"
                >
                  <BellOff className="w-4 h-4" />
                  <span>{isMuted ? 'Unmute' : 'Mute forever'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="my-1 border-t border-slate-100 dark:border-slate-700/70" />

          <button
            type="button"
            onClick={() => {
              onViewProfile();
              closeAll();
            }}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
          >
            <UserCircle className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>View profile</span>
          </button>

          {isDirect && onEditName && (
            <button
              type="button"
              onClick={() => {
                onEditName();
                closeAll();
              }}
              className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
            >
              <Pencil className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span>Edit name</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenWallpaper();
              closeAll();
            }}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
          >
            <Paintbrush className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Set Wallpaper</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleSharing();
              closeAll();
            }}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
          >
            <Share2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>{sharingDisabled ? 'Enable Sharing' : 'Disable Sharing'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onExportHistory();
              closeAll();
            }}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
          >
            <Download className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Export chat history</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClearHistory();
              closeAll();
            }}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left"
          >
            <Eraser className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Clear history</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onDeleteChat();
              closeAll();
            }}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-500 text-left"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete chat</span>
          </button>
        </div>
      )}
    </div>
  );
}
