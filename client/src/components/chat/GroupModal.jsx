import { useState, useEffect } from 'react';
import { X, Check, UserPlus, UserMinus } from 'lucide-react';
import { searchUsers } from '../../services/userService';
import { createGroupChat, updateGroupChat } from '../../services/chatService';
import { uploadChatAttachment } from '../../services/storageService';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../common/Avatar';

export default function GroupModal({ existingChat = null, initialType = 'group', onClose, onGroupSaved }) {
  const { user } = useAuth();
  const chatType = existingChat?.type || initialType;
  const isChannel = chatType === 'channel';
  const [name, setName] = useState(existingChat?.name || '');
  const [description, setDescription] = useState(existingChat?.description || '');
  const [iconURL, setIconURL] = useState(existingChat?.iconURL || '');
  const [allUsers, setAllUsers] = useState([]);
  const [selectedIds, setSelectedIds] = useState(existingChat?.members || [user.uid]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    searchUsers('', user.uid).then(setAllUsers).catch(() => {});
  }, [user.uid]);

  const toggleMember = async (uid) => {
    if (existingChat) {
      const isMember = selectedIds.includes(uid);
      if (isMember && uid === existingChat.createdBy) return;
      await updateGroupChat(existingChat.id, isMember ? { removeMemberUid: uid } : { addMemberUid: uid });
      setSelectedIds((prev) => (isMember ? prev.filter((id) => id !== uid) : [...prev, uid]));
      return;
    }

    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleIconUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { url } = await uploadChatAttachment(existingChat?.id || 'group_icons', file);
      setIconURL(url);
    } catch (err) {
      setError(err.message || 'Icon upload failed.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError(`${isChannel ? 'Channel' : 'Group'} name is required.`);
      return;
    }
    if (!existingChat && !isChannel && selectedIds.length < 2) {
      setError('Select at least 1 other member.');
      return;
    }

    setSaving(true);
    try {
      if (existingChat) {
        await updateGroupChat(existingChat.id, { name, iconURL });
        onGroupSaved({ ...existingChat, name, iconURL, members: selectedIds });
      } else {
        const created = await createGroupChat({
          name,
          description,
          iconURL,
          memberIds: selectedIds,
          createdBy: user.uid,
          type: chatType,
        });
        onGroupSaved(created);
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save group.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-tg-darkSurface text-slate-900 dark:text-slate-100 rounded-2xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">
            {existingChat
              ? `Manage ${isChannel ? 'Channel' : 'Group'}`
              : isChannel
                ? 'Create Channel'
                : 'Create Group Chat'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-3 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-3">
            <Avatar src={iconURL} name={name || 'G'} size="md" />
            <label className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              Upload Icon
              <input type="file" accept="image/*" className="hidden" onChange={handleIconUpload} />
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              {isChannel ? 'Channel Name' : 'Group Name'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isChannel ? 'Announcements' : 'Project Team'}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {isChannel && (
            <div>
              <label className="block text-sm font-medium mb-1">Description (optional)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this channel about?"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          )}

          <div>
            <p className="text-sm font-medium mb-2">Members</p>
            <div className="max-h-48 overflow-y-auto space-y-1 border border-slate-200 dark:border-slate-800 rounded-lg p-2">
              {allUsers.map((u) => {
                const isMember = selectedIds.includes(u.uid);
                return (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => toggleMember(u.uid)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors ${
                      isMember
                        ? 'bg-brand-50 dark:bg-brand-900/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={u.photoURL} name={u.name} size="sm" />
                      <span className="text-sm truncate">{u.name}</span>
                    </div>
                    {existingChat ? (
                      isMember ? (
                        <UserMinus className="w-4 h-4 text-red-500 shrink-0" />
                      ) : (
                        <UserPlus className="w-4 h-4 text-brand-600 shrink-0" />
                      )
                    ) : (
                      isMember && <Check className="w-4 h-4 text-brand-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg text-sm bg-brand-600 hover:bg-brand-700 text-white font-medium disabled:opacity-60"
            >
              {saving ? 'Saving...' : existingChat ? 'Save Group' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
