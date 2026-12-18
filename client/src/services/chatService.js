import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { db, isDemoMode } from './firebase';
import { sanitizeInput } from '../utils/sanitize';
import {
  getDemoChats,
  saveDemoChats,
  getDemoMessages,
  saveDemoMessages,
  subscribeDemoKey,
} from './demoStore';

const PAGE_SIZE = 25;

/**
 * Generate deterministic ID for 1-to-1 direct chats so duplicate rooms aren't created.
 */
export function getDirectChatId(uidA, uidB) {
  return [uidA, uidB].sort().join('_');
}

/**
 * Find or create a 1-to-1 direct chat between two users.
 */
export async function createOrGetDirectChat(currentUid, otherUid) {
  const chatId = getDirectChatId(currentUid, otherUid);
  if (isDemoMode) {
    const chats = getDemoChats();
    const existing = chats.find((c) => c.id === chatId);
    if (existing) return existing;
    const newChat = {
      id: chatId,
      type: 'direct',
      members: [currentUid, otherUid].sort(),
      createdBy: currentUid,
      lastMessage: null,
      unreadCounts: { [currentUid]: 0, [otherUid]: 0 },
      updatedAt: Date.now(),
    };
    saveDemoChats([newChat, ...chats]);
    return newChat;
  }

  const chatRef = doc(db, 'chats', chatId);
  const snap = await getDoc(chatRef);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() };
  }

  const newChat = {
    type: 'direct',
    members: [currentUid, otherUid].sort(),
    createdBy: currentUid,
    lastMessage: null,
    unreadCounts: { [currentUid]: 0, [otherUid]: 0 },
    updatedAt: serverTimestamp(),
  };
  await setDoc(chatRef, newChat);
  return { id: chatId, ...newChat };
}

/**
 * Find or create the user's personal "Saved Messages" cloud chat.
 */
export async function createOrGetSavedMessages(uid) {
  const chatId = `saved_${uid}`;
  if (isDemoMode) {
    const chats = getDemoChats();
    const existing = chats.find((c) => c.id === chatId);
    if (existing) return existing;
    const savedChat = {
      id: chatId,
      type: 'saved',
      name: 'Saved Messages',
      members: [uid],
      createdBy: uid,
      lastMessage: null,
      unreadCounts: { [uid]: 0 },
      pinnedBy: [uid],
      mutedBy: [],
      updatedAt: Date.now(),
    };
    saveDemoChats([savedChat, ...chats]);
    return savedChat;
  }

  const chatRef = doc(db, 'chats', chatId);
  const snap = await getDoc(chatRef);
  if (snap.exists()) return { id: snap.id, ...snap.data() };

  const savedChat = {
    type: 'saved',
    name: 'Saved Messages',
    members: [uid],
    createdBy: uid,
    lastMessage: null,
    unreadCounts: { [uid]: 0 },
    pinnedBy: [uid],
    mutedBy: [],
    updatedAt: serverTimestamp(),
  };
  await setDoc(chatRef, savedChat);
  return { id: chatId, ...savedChat };
}

/**
 * Create a new group chat or broadcast channel.
 */
export async function createGroupChat({
  name,
  iconURL = '',
  memberIds = [],
  createdBy,
  type = 'group',
  description = '',
}) {
  const uniqueMembers = Array.from(new Set([createdBy, ...memberIds]));
  const unreadCounts = {};
  uniqueMembers.forEach((id) => {
    unreadCounts[id] = 0;
  });

  const chatType = type === 'channel' ? 'channel' : 'group';

  if (isDemoMode) {
    const newChat = {
      id: `${chatType}_${Date.now()}`,
      type: chatType,
      name: sanitizeInput(name) || (chatType === 'channel' ? 'New Channel' : 'New Group'),
      description: sanitizeInput(description),
      iconURL,
      members: uniqueMembers,
      createdBy,
      lastMessage: null,
      unreadCounts,
      pinnedBy: [],
      mutedBy: [],
      updatedAt: Date.now(),
    };
    saveDemoChats([newChat, ...getDemoChats()]);
    return newChat;
  }

  const payload = {
    type: chatType,
    name: sanitizeInput(name) || (chatType === 'channel' ? 'New Channel' : 'New Group'),
    description: sanitizeInput(description),
    iconURL,
    members: uniqueMembers,
    createdBy,
    lastMessage: null,
    unreadCounts,
    pinnedBy: [],
    mutedBy: [],
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, 'chats'), payload);
  return { id: docRef.id, ...payload };
}

/**
 * Update group metadata or members.
 */
export async function updateGroupChat(chatId, updates) {
  if (isDemoMode) {
    const chats = getDemoChats().map((c) => {
      if (c.id !== chatId) return c;
      let members = [...(c.members || [])];
      if (updates.addMemberUid && !members.includes(updates.addMemberUid)) {
        members.push(updates.addMemberUid);
      }
      if (updates.removeMemberUid) {
        members = members.filter((id) => id !== updates.removeMemberUid);
      }
      return {
        ...c,
        name: updates.name !== undefined ? sanitizeInput(updates.name) : c.name,
        iconURL: updates.iconURL !== undefined ? updates.iconURL : c.iconURL,
        members,
        updatedAt: Date.now(),
      };
    });
    saveDemoChats(chats);
    return;
  }

  const chatRef = doc(db, 'chats', chatId);
  const clean = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) clean.name = sanitizeInput(updates.name);
  if (updates.iconURL !== undefined) clean.iconURL = updates.iconURL;
  if (updates.addMemberUid) clean.members = arrayUnion(updates.addMemberUid);
  if (updates.removeMemberUid) clean.members = arrayRemove(updates.removeMemberUid);
  await updateDoc(chatRef, clean);
}

/**
 * Subscribe to all chats where the user is a member, ordered by updatedAt desc.
 */
export function subscribeToUserChats(uid, callback) {
  if (isDemoMode) {
    const emit = () => {
      const list = getDemoChats()
        .filter((c) => c.members?.includes(uid))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      callback(list);
    };
    emit();
    return subscribeDemoKey((k) => k === 'pulsechat_demo_chats', emit);
  }

  const q = query(
    collection(db, 'chats'),
    where('members', 'array-contains', uid),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(q, (snapshot) => {
    const chats = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(chats);
  });
}

/**
 * Subscribe to the latest page of messages in a chat.
 */
export function subscribeToLatestMessages(chatId, callback, pageSize = PAGE_SIZE) {
  if (isDemoMode) {
    const emit = () => {
      const all = getDemoMessages(chatId);
      const slice = all.slice(-pageSize);
      callback({
        messages: slice,
        oldestDoc: slice.length > 0 ? slice[0].id : null,
        hasMore: all.length > pageSize,
      });
    };
    emit();
    return subscribeDemoKey((k) => k === `pulsechat_demo_messages_${chatId}`, emit);
  }

  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );

  return onSnapshot(q, (snapshot) => {
    const docs = snapshot.docs;
    const messages = docs.map((d) => ({ id: d.id, ...d.data() })).reverse();
    const oldestDoc = docs.length > 0 ? docs[docs.length - 1] : null;
    callback({ messages, oldestDoc, hasMore: docs.length === pageSize });
  });
}

/**
 * Fetch older messages for infinite scroll pagination.
 */
export async function fetchOlderMessages(chatId, cursorDoc, pageSize = PAGE_SIZE) {
  if (!cursorDoc) return { messages: [], oldestDoc: null, hasMore: false };
  if (isDemoMode) {
    const all = getDemoMessages(chatId);
    const idx = all.findIndex((m) => m.id === cursorDoc);
    if (idx <= 0) return { messages: [], oldestDoc: null, hasMore: false };
    const start = Math.max(0, idx - pageSize);
    const slice = all.slice(start, idx);
    return {
      messages: slice,
      oldestDoc: slice.length > 0 ? slice[0].id : null,
      hasMore: start > 0,
    };
  }
  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'desc'),
    startAfter(cursorDoc),
    limit(pageSize)
  );
  const snap = await getDocs(q);
  const docs = snap.docs;
  return {
    messages: docs.map((d) => ({ id: d.id, ...d.data() })).reverse(),
    oldestDoc: docs.length > 0 ? docs[docs.length - 1] : null,
    hasMore: docs.length === pageSize,
  };
}

/**
 * Persist a new message to Firestore and update parent chat metadata + unread counts.
 */
export async function sendMessageToFirestore({
  chatId,
  senderId,
  text = '',
  type = 'text',
  fileURL = '',
  fileName = '',
  replyTo = null,
  forwardedFrom = null,
  memberIds = [],
}) {
  const cleanText = sanitizeInput(text);
  const previewText =
    type === 'text'
      ? cleanText
      : type === 'image'
        ? '📷 Photo'
        : type === 'audio'
          ? '🎤 Voice message'
          : `📎 ${fileName || 'File'}`;

  if (isDemoMode) {
    const newMsg = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderId,
      text: cleanText,
      type,
      fileURL,
      fileName,
      replyTo,
      forwardedFrom,
      reactions: {},
      readBy: [senderId],
      deliveredTo: [senderId],
      edited: false,
      deleted: false,
      createdAt: Date.now(),
    };
    const existing = getDemoMessages(chatId);
    saveDemoMessages(chatId, [...existing, newMsg]);

    const chats = getDemoChats().map((c) => {
      if (c.id !== chatId) return c;
      const unreadCounts = { ...(c.unreadCounts || {}) };
      memberIds.forEach((uid) => {
        if (uid !== senderId) unreadCounts[uid] = (unreadCounts[uid] || 0) + 1;
      });
      return {
        ...c,
        lastMessage: {
          id: newMsg.id,
          text: previewText,
          senderId,
          type,
          createdAt: newMsg.createdAt,
        },
        unreadCounts,
        updatedAt: newMsg.createdAt,
      };
    });
    saveDemoChats(chats);
    return newMsg;
  }

  const msgPayload = {
    senderId,
    text: cleanText,
    type,
    fileURL,
    fileName,
    replyTo,
    forwardedFrom,
    reactions: {},
    readBy: [senderId],
    deliveredTo: [senderId],
    edited: false,
    deleted: false,
    createdAt: serverTimestamp(),
  };

  const msgRef = await addDoc(collection(db, 'chats', chatId, 'messages'), msgPayload);

  const chatUpdates = {
    lastMessage: {
      id: msgRef.id,
      text: previewText,
      senderId,
      type,
      createdAt: Date.now(),
    },
    updatedAt: serverTimestamp(),
  };

  memberIds.forEach((uid) => {
    if (uid !== senderId) {
      chatUpdates[`unreadCounts.${uid}`] = increment(1);
    }
  });

  await updateDoc(doc(db, 'chats', chatId), chatUpdates);

  return { id: msgRef.id, ...msgPayload, createdAt: Date.now() };
}

/**
 * Edit an existing message.
 */
export async function editMessage(chatId, messageId, newText) {
  if (isDemoMode) {
    const msgs = getDemoMessages(chatId).map((m) =>
      m.id === messageId ? { ...m, text: sanitizeInput(newText), edited: true } : m
    );
    saveDemoMessages(chatId, msgs);
    return;
  }
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  await updateDoc(msgRef, {
    text: sanitizeInput(newText),
    edited: true,
    editedAt: serverTimestamp(),
  });
}

/**
 * Soft-delete an existing message.
 */
export async function deleteMessage(chatId, messageId) {
  if (isDemoMode) {
    const msgs = getDemoMessages(chatId).map((m) =>
      m.id === messageId ? { ...m, text: '', fileURL: '', deleted: true } : m
    );
    saveDemoMessages(chatId, msgs);
    return;
  }
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  await updateDoc(msgRef, {
    text: '',
    fileURL: '',
    deleted: true,
  });
}

/**
 * Toggle an emoji reaction on a message.
 */
export async function toggleMessageReaction(chatId, messageId, emoji, uid, hasReacted) {
  if (isDemoMode) {
    const msgs = getDemoMessages(chatId).map((m) => {
      if (m.id !== messageId) return m;
      const reactions = { ...(m.reactions || {}) };
      const current = reactions[emoji] || [];
      reactions[emoji] = hasReacted
        ? current.filter((id) => id !== uid)
        : Array.from(new Set([...current, uid]));
      return { ...m, reactions };
    });
    saveDemoMessages(chatId, msgs);
    return;
  }
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  await updateDoc(msgRef, {
    [`reactions.${emoji}`]: hasReacted ? arrayRemove(uid) : arrayUnion(uid),
  });
}

/**
 * Mark unread messages as read and reset unread count for current user.
 */
export async function markChatAsRead(chatId, uid, messageIds = []) {
  if (isDemoMode) {
    const chats = getDemoChats().map((c) =>
      c.id === chatId
        ? { ...c, unreadCounts: { ...(c.unreadCounts || {}), [uid]: 0 } }
        : c
    );
    saveDemoChats(chats);
    if (messageIds.length > 0) {
      const msgs = getDemoMessages(chatId).map((m) =>
        messageIds.includes(m.id)
          ? {
              ...m,
              readBy: Array.from(new Set([...(m.readBy || []), uid])),
              deliveredTo: Array.from(new Set([...(m.deliveredTo || []), uid])),
            }
          : m
      );
      saveDemoMessages(chatId, msgs);
    }
    return;
  }

  const chatRef = doc(db, 'chats', chatId);
  await updateDoc(chatRef, {
    [`unreadCounts.${uid}`]: 0,
  });

  await Promise.all(
    messageIds.map((msgId) =>
      updateDoc(doc(db, 'chats', chatId, 'messages', msgId), {
        readBy: arrayUnion(uid),
        deliveredTo: arrayUnion(uid),
      }).catch(() => {})
    )
  );
}

/**
 * Pin or unpin a specific message inside a chat.
 */
export async function pinChatMessage(chatId, message) {
  const pinnedPayload = message
    ? {
        id: message.id,
        text: message.text || (message.type === 'image' ? 'Photo' : 'Attachment'),
        senderId: message.senderId,
      }
    : null;

  if (isDemoMode) {
    const chats = getDemoChats().map((c) =>
      c.id === chatId ? { ...c, pinnedMessage: pinnedPayload } : c
    );
    saveDemoChats(chats);
    return pinnedPayload;
  }

  await updateDoc(doc(db, 'chats', chatId), {
    pinnedMessage: pinnedPayload,
  });
  return pinnedPayload;
}

/**
 * Pin or unpin a chat conversation in the sidebar for a user.
 */
export async function toggleChatPin(chatId, uid, shouldPin) {
  if (isDemoMode) {
    const chats = getDemoChats().map((c) => {
      if (c.id !== chatId) return c;
      const current = c.pinnedBy || [];
      return {
        ...c,
        pinnedBy: shouldPin
          ? Array.from(new Set([...current, uid]))
          : current.filter((id) => id !== uid),
      };
    });
    saveDemoChats(chats);
    return;
  }

  await updateDoc(doc(db, 'chats', chatId), {
    pinnedBy: shouldPin ? arrayUnion(uid) : arrayRemove(uid),
  });
}

/**
 * Mute or unmute notifications for a chat conversation.
 */
export async function toggleChatMute(chatId, uid, shouldMute) {
  if (isDemoMode) {
    const chats = getDemoChats().map((c) => {
      if (c.id !== chatId) return c;
      const current = c.mutedBy || [];
      return {
        ...c,
        mutedBy: shouldMute
          ? Array.from(new Set([...current, uid]))
          : current.filter((id) => id !== uid),
      };
    });
    saveDemoChats(chats);
    return;
  }

  await updateDoc(doc(db, 'chats', chatId), {
    mutedBy: shouldMute ? arrayUnion(uid) : arrayRemove(uid),
  });
}

/**
 * Toggle sharing/forwarding restriction for a chat.
 */
export async function toggleChatSharing(chatId, sharingDisabled) {
  if (isDemoMode) {
    const chats = getDemoChats().map((c) =>
      c.id === chatId ? { ...c, sharingDisabled: Boolean(sharingDisabled) } : c
    );
    saveDemoChats(chats);
    return;
  }
  await updateDoc(doc(db, 'chats', chatId), {
    sharingDisabled: Boolean(sharingDisabled),
  });
}

/**
 * Toggle sound notifications for a chat.
 */
export async function toggleChatSound(chatId, soundDisabled) {
  if (isDemoMode) {
    const chats = getDemoChats().map((c) =>
      c.id === chatId ? { ...c, soundDisabled: Boolean(soundDisabled) } : c
    );
    saveDemoChats(chats);
    return;
  }
  await updateDoc(doc(db, 'chats', chatId), {
    soundDisabled: Boolean(soundDisabled),
  });
}

/**
 * Set custom wallpaper preset for a chat.
 */
export async function setChatWallpaper(chatId, wallpaper) {
  if (isDemoMode) {
    const chats = getDemoChats().map((c) =>
      c.id === chatId ? { ...c, wallpaper } : c
    );
    saveDemoChats(chats);
    return;
  }
  await updateDoc(doc(db, 'chats', chatId), {
    wallpaper,
  });
}

/**
 * Clear all messages in a chat.
 */
export async function clearChatHistory(chatId) {
  if (isDemoMode) {
    saveDemoMessages(chatId, []);
    const chats = getDemoChats().map((c) =>
      c.id === chatId ? { ...c, lastMessage: null, pinnedMessage: null } : c
    );
    saveDemoChats(chats);
    return;
  }

  const snap = await getDocs(collection(db, 'chats', chatId, 'messages'));
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.delete(d.ref));
  batch.update(doc(db, 'chats', chatId), {
    lastMessage: null,
    pinnedMessage: null,
  });
  await batch.commit();
}

/**
 * Delete a chat room completely.
 */
export async function deleteChatRoom(chatId) {
  if (isDemoMode) {
    saveDemoMessages(chatId, []);
    const chats = getDemoChats().filter((c) => c.id !== chatId);
    saveDemoChats(chats);
    return;
  }
  await clearChatHistory(chatId);
  await deleteDoc(doc(db, 'chats', chatId));
}

/**
 * Persist an incoming WebSocket message into local demo store (for 2-way cross-browser sync).
 */
export function syncIncomingDemoMessage(chatId, message, currentUid) {
  if (!isDemoMode || !chatId || !message?.id) return;
  const existing = getDemoMessages(chatId);
  if (!existing.some((m) => m.id === message.id)) {
    saveDemoMessages(chatId, [...existing, message]);
  }
  const chats = getDemoChats();
  const hasChat = chats.some((c) => c.id === chatId);
  const previewText =
    message.type === 'text'
      ? message.text
      : message.type === 'image'
        ? '📷 Photo'
        : message.type === 'audio'
          ? '🎤 Voice message'
          : `📎 ${message.fileName || 'File'}`;

  if (hasChat) {
    saveDemoChats(
      chats.map((c) => {
        if (c.id !== chatId) return c;
        const unreadCounts = { ...(c.unreadCounts || {}) };
        if (message.senderId !== currentUid) {
          unreadCounts[currentUid] = (unreadCounts[currentUid] || 0) + 1;
        }
        return {
          ...c,
          lastMessage: {
            id: message.id,
            text: previewText,
            senderId: message.senderId,
            type: message.type || 'text',
            createdAt: message.createdAt || Date.now(),
          },
          unreadCounts,
          updatedAt: message.createdAt || Date.now(),
        };
      })
    );
  } else {
    const members = Array.from(
      new Set([currentUid, message.senderId, ...(message.recipientIds || [])].filter(Boolean))
    );
    const newChat = {
      id: chatId,
      type: members.length > 2 ? 'group' : 'direct',
      members,
      createdBy: message.senderId,
      lastMessage: {
        id: message.id,
        text: previewText,
        senderId: message.senderId,
        type: message.type || 'text',
        createdAt: message.createdAt || Date.now(),
      },
      unreadCounts: { [currentUid]: message.senderId !== currentUid ? 1 : 0 },
      updatedAt: message.createdAt || Date.now(),
    };
    saveDemoChats([newChat, ...chats]);
  }
}

export function syncIncomingDemoChat(chat) {
  if (!isDemoMode || !chat?.id) return;
  const chats = getDemoChats();
  const exists = chats.some((c) => c.id === chat.id);
  saveDemoChats(
    exists ? chats.map((c) => (c.id === chat.id ? { ...c, ...chat } : c)) : [chat, ...chats]
  );
}
