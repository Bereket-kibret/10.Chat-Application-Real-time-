const USERS_KEY = 'pulsechat_demo_users';
const CHATS_KEY = 'pulsechat_demo_chats';
const MESSAGES_PREFIX = 'pulsechat_demo_messages_';
const SESSION_KEY = 'pulsechat_demo_session';
const BLOCKED_PREFIX = 'pulsechat_demo_blocked_';

const SEED_USERS = [
  {
    uid: 'demo-alice',
    name: 'Alice Johnson',
    email: 'alice@pulsechat.demo',
    photoURL: '',
    status: 'Available for chat',
    lastSeen: Date.now() - 120000,
  },
  {
    uid: 'demo-bob',
    name: 'Bob Smith',
    email: 'bob@pulsechat.demo',
    photoURL: '',
    status: 'At work',
    lastSeen: Date.now() - 3600000,
  },
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent('pulsechat:demo-update', { detail: { key } }));
}

export function getDemoUsers() {
  const existing = readJson(USERS_KEY, null);
  if (existing) return existing;
  writeJson(USERS_KEY, SEED_USERS);
  return SEED_USERS;
}

export function saveDemoUser(userObj) {
  const users = getDemoUsers();
  const idx = users.findIndex((u) => u.uid === userObj.uid);
  if (idx >= 0) {
    users[idx] = { ...users[idx], ...userObj };
  } else {
    users.push(userObj);
  }
  writeJson(USERS_KEY, users);
  return idx >= 0 ? users[idx] : userObj;
}

export function getDemoSession() {
  return readJson(SESSION_KEY, null);
}

export function setDemoSession(userObj) {
  if (!userObj) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  writeJson(SESSION_KEY, userObj);
}

export function makeDemoToken(userObj) {
  const payload = JSON.stringify({
    uid: userObj.uid,
    name: userObj.name || userObj.displayName || 'User',
    email: userObj.email || '',
  });
  return `demo-token:${window.btoa(unescape(encodeURIComponent(payload)))}`;
}

export function wrapDemoUser(userObj) {
  if (!userObj) return null;
  return {
    ...userObj,
    displayName: userObj.name || userObj.displayName || 'User',
    getIdToken: async () => makeDemoToken(userObj),
  };
}

export function getDemoChats() {
  return readJson(CHATS_KEY, []);
}

export function saveDemoChats(chats) {
  writeJson(CHATS_KEY, chats);
}

export function getDemoMessages(chatId) {
  return readJson(`${MESSAGES_PREFIX}${chatId}`, []);
}

export function saveDemoMessages(chatId, messages) {
  writeJson(`${MESSAGES_PREFIX}${chatId}`, messages);
}

export function getDemoBlocked(uid) {
  return readJson(`${BLOCKED_PREFIX}${uid}`, []);
}

export function saveDemoBlocked(uid, list) {
  writeJson(`${BLOCKED_PREFIX}${uid}`, list);
}

export function subscribeDemoKey(matchFn, callback) {
  const handler = (e) => {
    const key = e.detail?.key || e.key;
    if (!key || matchFn(key)) {
      callback();
    }
  };
  window.addEventListener('pulsechat:demo-update', handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener('pulsechat:demo-update', handler);
    window.removeEventListener('storage', handler);
  };
}
