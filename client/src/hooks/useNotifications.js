import { useEffect, useCallback } from 'react';

export function useNotifications() {
  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  const notifyMessage = useCallback(({ title, body, icon }) => {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;
    if (document.visibilityState === 'visible') return;

    try {
      new Notification(title || 'New Message', {
        body: body || 'You have a new message',
        icon: icon || undefined,
      });
    } catch {
      // Ignore environments where Notification constructor is restricted
    }
  }, []);

  return { notifyMessage };
}
