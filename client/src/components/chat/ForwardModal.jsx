import { X, Bookmark, Forward } from 'lucide-react';
import Avatar from '../common/Avatar';

export default function ForwardModal({ chats, userCache, currentUid, onClose, onForwardTo }) {
  const getTitle = (chat) => {
    if (chat.type === 'saved') return 'Saved Messages';
    if (chat.type === 'group' || chat.type === 'channel') return chat.name || 'Chat';
    const otherUid = chat.members?.find((id) => id !== currentUid);
    return userCache[otherUid]?.name || 'Direct Chat';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-tg-darkSurface rounded-2xl w-full max-w-sm p-5 border border-slate-200 dark:border-slate-800 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-base flex items-center gap-2">
            <Forward className="w-4 h-4 text-brand-500" /> Forward to...
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {chats.map((chat) => {
            const title = getTitle(chat);
            const otherUid = chat.type === 'direct' ? chat.members?.find((id) => id !== currentUid) : null;
            const avatar = chat.type === 'direct' ? userCache[otherUid]?.photoURL : chat.iconURL;

            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => onForwardTo(chat)}
                className="w-full py-2.5 px-2 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg text-left"
              >
                {chat.type === 'saved' ? (
                  <div className="w-9 h-9 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0">
                    <Bookmark className="w-4 h-4" />
                  </div>
                ) : (
                  <Avatar src={avatar} name={title} size="sm" />
                )}
                <span className="text-sm font-medium truncate">{title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
