import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, isDemoMode } from '../services/firebase';
import {
  getDemoUsers,
  saveDemoUser,
  getDemoSession,
  setDemoSession,
  wrapDemoUser,
} from '../services/demoStore';
import {
  upsertUserProfile,
  getUserProfile,
  getBlockedUsers,
  toggleBlockUser,
  getContactNicknames,
  setContactNickname,
} from '../services/userService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [contactNicknames, setContactNicknames] = useState({});
  const [loading, setLoading] = useState(true);

  const loadUserDetails = useCallback(async (firebaseUser) => {
    if (!firebaseUser) {
      setProfile(null);
      setBlockedUsers([]);
      setContactNicknames({});
      return;
    }
    const existing = await getUserProfile(firebaseUser.uid);
    if (existing) {
      setProfile(existing);
    } else {
      const created = await upsertUserProfile(firebaseUser);
      setProfile(created);
    }
    const [blocked, nicknames] = await Promise.all([
      getBlockedUsers(firebaseUser.uid),
      getContactNicknames(firebaseUser.uid),
    ]);
    setBlockedUsers(blocked);
    setContactNicknames(nicknames);
  }, []);

  useEffect(() => {
    if (isDemoMode) {
      const session = getDemoSession();
      if (session) {
        const wrapped = wrapDemoUser(session);
        setUser(wrapped);
        loadUserDetails(wrapped).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
      return undefined;
    }

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      try {
        await loadUserDetails(firebaseUser);
      } catch (err) {
        console.error('Error loading user profile:', err);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, [loadUserDetails]);

  const registerWithEmail = async (name, email, password) => {
    if (isDemoMode) {
      const users = getDemoUsers();
      if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
        throw new Error('An account with this email already exists.');
      }
      const newUser = {
        uid: `demo-${Date.now()}`,
        name,
        email,
        password,
        photoURL: '',
        status: 'Hey there! I am using PulseChat.',
        lastSeen: Date.now(),
      };
      saveDemoUser(newUser);
      setDemoSession(newUser);
      const wrapped = wrapDemoUser(newUser);
      setUser(wrapped);
      setProfile(newUser);
      return wrapped;
    }
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    const created = await upsertUserProfile(cred.user, { name });
    setProfile(created);
    return cred.user;
  };

  const loginWithEmail = async (email, password) => {
    if (isDemoMode) {
      const users = getDemoUsers();
      const found = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!found || (found.password && found.password !== password)) {
        throw new Error('Invalid email or password.');
      }
      setDemoSession(found);
      const wrapped = wrapDemoUser(found);
      setUser(wrapped);
      setProfile(found);
      return wrapped;
    }
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  };

  const loginWithGoogle = async () => {
    if (isDemoMode) {
      const demoGoogle = {
        uid: 'demo-google-user',
        name: 'Demo Google User',
        email: 'demo.google@pulsechat.demo',
        photoURL: '',
        status: 'Hey there! I am using PulseChat.',
        lastSeen: Date.now(),
      };
      saveDemoUser(demoGoogle);
      setDemoSession(demoGoogle);
      const wrapped = wrapDemoUser(demoGoogle);
      setUser(wrapped);
      setProfile(demoGoogle);
      return wrapped;
    }
    const cred = await signInWithPopup(auth, googleProvider);
    await upsertUserProfile(cred.user);
    return cred.user;
  };

  const logout = async () => {
    if (isDemoMode) {
      setDemoSession(null);
      setUser(null);
      setProfile(null);
      return;
    }
    await signOut(auth);
  };

  const resetPassword = async (email) => {
    if (isDemoMode) {
      return;
    }
    await sendPasswordResetEmail(auth, email);
  };

  const updateUserProfile = async (updates) => {
    if (!user) return;
    if (!isDemoMode && (updates.name || updates.photoURL)) {
      await updateProfile(user, {
        displayName: updates.name ?? user.displayName,
        photoURL: updates.photoURL ?? user.photoURL,
      });
    }
    const updated = await upsertUserProfile(user, updates);
    if (isDemoMode) {
      const merged = { ...profile, ...updated };
      setDemoSession(merged);
      setUser(wrapDemoUser(merged));
    }
    setProfile((prev) => ({ ...prev, ...updated }));
  };

  const toggleBlock = async (targetUid) => {
    if (!user) return;
    const isBlocked = blockedUsers.includes(targetUid);
    await toggleBlockUser(user.uid, targetUid, !isBlocked);
    setBlockedUsers((prev) =>
      isBlocked ? prev.filter((id) => id !== targetUid) : [...prev, targetUid]
    );
  };

  const renameContact = async (targetUid, newName) => {
    if (!user || !targetUid) return;
    const saved = await setContactNickname(user.uid, targetUid, newName);
    setContactNicknames((prev) => {
      const next = { ...prev };
      if (saved) next[targetUid] = saved;
      else delete next[targetUid];
      return next;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        blockedUsers,
        contactNicknames,
        loading,
        registerWithEmail,
        loginWithEmail,
        loginWithGoogle,
        logout,
        resetPassword,
        updateUserProfile,
        toggleBlock,
        renameContact,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
