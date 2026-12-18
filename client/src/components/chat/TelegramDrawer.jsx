import {
  Bookmark,
  Users,
  Megaphone,
  UserSearch,
  Moon,
  Sun,
  Settings,
  LogOut,
  Columns2,
  UserCircle,
  ChevronDown,
  Folder,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import Avatar from '../common/Avatar';

export default function TelegramDrawer({
  open,
  onClose,
  onOpenSavedMessages,
  onOpenContacts,
  onOpenNewGroup,
  onOpenNewChannel,
  onOpenProfile,
}) {
  const { user, profile, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  if (!open) return null;

  const primaryItems = [
    { icon: UserCircle, label: 'My Profile', action: onOpenProfile },
    { icon: Users, label: 'New Group', action: onOpenNewGroup },
    { icon: Megaphone, label: 'New Channel', action: onOpenNewChannel },
  ];

  const secondaryItems = [
    { icon: UserSearch, label: 'Contacts', action: onOpenContacts },
    { icon: Folder, label: '2-User Split View', iconOverride: Columns2, action: () => navigate('/split') },
    { icon: Bookmark, label: 'Saved Messages', action: onOpenSavedMessages },
    { icon: Settings, label: 'Settings', action: onOpenProfile },
  ];

  const renderRow = ({ icon: Icon, iconOverride: OverrideIcon, label, action }) => {
    const RenderIcon = OverrideIcon || Icon;
    return (
      <button
        key={label}
        type="button"
        onClick={() => {
          onClose();
          action();
        }}
        className="w-full px-5 py-3 flex items-center gap-5 text-[15px] font-medium text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
      >
        <RenderIcon className="w-5 h-5 text-slate-500 dark:text-tg-darkMuted" />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#1d2733] h-full shadow-2xl flex flex-col">
        {/* Telegram / Plus Dark Drawer Header */}
        <div className="px-5 pt-5 pb-4 bg-brand-600 dark:bg-[#222e3a] text-white border-b border-black/10 dark:border-[#151e27]">
          <div className="flex items-start justify-between mb-3">
            <Avatar
              src={profile?.photoURL || user?.photoURL}
              name={profile?.name || user?.displayName}
              size="lg"
              online={true}
            />

            <div className="flex flex-col items-end gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="p-1.5 rounded-full hover:bg-white/10 text-white"
                aria-label="Toggle Night Mode"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Night Mode'}
              >
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSavedMessages();
                }}
                className="w-8 h-8 rounded-full bg-brand-500/80 hover:bg-brand-500 text-white flex items-center justify-center shadow"
                aria-label="Saved Messages"
                title="Saved Messages"
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="font-semibold text-base truncate">
                {profile?.name || user?.displayName}
              </p>
              <p className="text-xs text-white/75 dark:text-tg-darkMuted truncate">
                {user?.email}
              </p>
            </div>
            <ChevronDown className="w-4 h-4 text-white/70 shrink-0" />
          </div>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-tg-darkDivider">
          <div className="py-1.5">{primaryItems.map(renderRow)}</div>
          <div className="py-1.5">{secondaryItems.map(renderRow)}</div>
        </nav>

        <div className="border-t border-slate-200 dark:border-tg-darkDivider p-2">
          <button
            type="button"
            onClick={logout}
            className="w-full px-4 py-2.5 flex items-center gap-3 text-sm font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
