import { useState, useEffect } from 'react';
import { X, Search } from 'lucide-react';
import { searchUsers } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../common/Avatar';

export default function UserSearchModal({ onClose, onSelectUser }) {
  const { user } = useAuth();
  const { presenceMap, directoryUsers } = useSocket();
  const [term, setTerm] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const localUsers = await searchUsers(term, user.uid);
        const queryLower = term.trim().toLowerCase();
        const mergedMap = new Map();
        localUsers.forEach((u) => mergedMap.set(u.uid, u));
        directoryUsers.forEach((u) => {
          if (u.uid === user.uid) return;
          if (
            !queryLower ||
            u.name?.toLowerCase().includes(queryLower) ||
            u.email?.toLowerCase().includes(queryLower)
          ) {
            mergedMap.set(u.uid, { ...mergedMap.get(u.uid), ...u });
          }
        });
        if (active) setResults(Array.from(mergedMap.values()));
      } catch (err) {
        console.error('User search failed:', err);
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, user.uid, directoryUsers]);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-tg-darkSurface text-slate-900 dark:text-slate-100 rounded-2xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">New Direct Chat</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative mb-4">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search by name or email..."
            autoFocus
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Searching users...</p>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No users found.</p>
          ) : (
            results.map((u) => (
              <button
                key={u.uid}
                type="button"
                onClick={() => onSelectUser(u)}
                className="w-full py-2.5 px-2 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg text-left transition-colors"
              >
                <Avatar
                  src={u.photoURL}
                  name={u.name}
                  online={Boolean(presenceMap[u.uid]?.online)}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm truncate">{u.name}</p>
                  <p className="text-xs text-slate-500 truncate">{u.email}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
