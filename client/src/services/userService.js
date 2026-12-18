import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  addDoc,
  query,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db, isDemoMode } from './firebase';
import { sanitizeInput } from '../utils/sanitize';
import {
  getDemoUsers,
  saveDemoUser,
  getDemoBlocked,
  saveDemoBlocked,
} from './demoStore';

/**
 * Create or update a user document in Firestore.
 */
export async function upsertUserProfile(user, extra = {}) {
  if (!user?.uid) return;
  const payload = {
    uid: user.uid,
    name: sanitizeInput(extra.name ?? user.displayName ?? user.email?.split('@')[0] ?? 'User'),
    email: user.email || '',
    photoURL: extra.photoURL ?? user.photoURL ?? '',
    status: sanitizeInput(extra.status ?? 'Hey there! I am using PulseChat.'),
    lastSeen: isDemoMode ? Date.now() : serverTimestamp(),
  };
  if (isDemoMode) {
    return saveDemoUser(payload);
  }
  const userRef = doc(db, 'users', user.uid);
  await setDoc(userRef, payload, { merge: true });
  return payload;
}

/**
 * Fetch a single user profile by UID.
 */
export async function getUserProfile(uid) {
  if (!uid) return null;
  if (isDemoMode) {
    return getDemoUsers().find((u) => u.uid === uid) || null;
  }
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { uid: snap.id, ...snap.data() } : null;
}

/**
 * Search users by name or email (case-insensitive substring match).
 */
export async function searchUsers(searchTerm, currentUid) {
  const term = (searchTerm || '').trim().toLowerCase();
  if (isDemoMode) {
    return getDemoUsers().filter(
      (u) =>
        u.uid !== currentUid &&
        (!term || u.name?.toLowerCase().includes(term) || u.email?.toLowerCase().includes(term))
    );
  }
  const snap = await getDocs(query(collection(db, 'users'), limit(100)));
  const users = [];
  snap.forEach((docSnap) => {
    if (docSnap.id === currentUid) return;
    const data = { uid: docSnap.id, ...docSnap.data() };
    if (
      !term ||
      data.name?.toLowerCase().includes(term) ||
      data.email?.toLowerCase().includes(term)
    ) {
      users.push(data);
    }
  });
  return users;
}

/**
 * Block or unblock a user.
 */
export async function toggleBlockUser(currentUid, targetUid, shouldBlock) {
  if (isDemoMode) {
    const list = getDemoBlocked(currentUid);
    const updated = shouldBlock
      ? Array.from(new Set([...list, targetUid]))
      : list.filter((id) => id !== targetUid);
    saveDemoBlocked(currentUid, updated);
    return;
  }
  const blockRef = doc(db, 'users', currentUid, 'blocked', targetUid);
  if (shouldBlock) {
    await setDoc(blockRef, { blockedAt: serverTimestamp() });
  } else {
    await deleteDoc(blockRef);
  }
}

/**
 * Fetch list of blocked user IDs for the current user.
 */
export async function getBlockedUsers(currentUid) {
  if (isDemoMode) {
    return getDemoBlocked(currentUid);
  }
  const snap = await getDocs(collection(db, 'users', currentUid, 'blocked'));
  return snap.docs.map((d) => d.id);
}

/**
 * Submit a user report to Firestore.
 */
export async function reportUser(reporterId, targetUid, reason) {
  if (isDemoMode) return;
  await addDoc(collection(db, 'reports'), {
    reporterId,
    targetUid,
    reason: sanitizeInput(reason) || 'Inappropriate behavior',
    createdAt: serverTimestamp(),
  });
}

const NICKNAMES_PREFIX = 'pulsechat_nicknames_';

/**
 * Get custom contact nicknames saved by the current user.
 */
export async function getContactNicknames(currentUid) {
  if (!currentUid) return {};
  if (isDemoMode) {
    try {
      const raw = localStorage.getItem(`${NICKNAMES_PREFIX}${currentUid}`);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }
  const snap = await getDocs(collection(db, 'users', currentUid, 'nicknames'));
  const map = {};
  snap.forEach((d) => {
    if (d.data()?.name) map[d.id] = d.data().name;
  });
  return map;
}

/**
 * Save or clear a custom nickname for another user.
 */
export async function setContactNickname(currentUid, targetUid, nickname) {
  if (!currentUid || !targetUid) return '';
  const clean = sanitizeInput(nickname);
  if (isDemoMode) {
    const current = await getContactNicknames(currentUid);
    if (clean) {
      current[targetUid] = clean;
    } else {
      delete current[targetUid];
    }
    localStorage.setItem(`${NICKNAMES_PREFIX}${currentUid}`, JSON.stringify(current));
    return clean;
  }
  const ref = doc(db, 'users', currentUid, 'nicknames', targetUid);
  if (clean) {
    await setDoc(ref, { name: clean, updatedAt: serverTimestamp() });
  } else {
    await deleteDoc(ref);
  }
  return clean;
}
