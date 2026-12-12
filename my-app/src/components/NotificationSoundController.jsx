// Mounted once for signed-in users (inside ProtectedRoute). Renders nothing except a small in-app toast.
//
// Wires the real notification events to the shared hub/sound service:
//   1. users/{uid}                        -> live sound preference + category switches (also syncs other tabs/devices)
//   2. notifications (unread, this user)  -> new documents after the first snapshot (server + weather adapter)
//   3. service-worker foreground relay    -> pushes that arrive while a PlantAid window is visible
// Duplicates across channels/tabs/sessions are removed by notificationHub, never here.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { MdClose, MdNotificationsActive } from 'react-icons/md';
import { db } from '../firebase/firebase';
import { useAuth } from '../pages/Auth/Service/AuthContext';
import { notificationHub, groupKeyFor } from '../service/notificationHub';
import { notificationSound } from '../service/notificationSound';
import { onForegroundPush } from '../service/pushClient';

const TOAST_MS = 6000;
const STALE_MS = 5000; // documents created before this session (cache replays, reconnects) stay silent

const toMs = (v) => {
  if (!v) return null;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v.toDate === 'function') return v.toDate().getTime();
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
};
const safePath = (url) => (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : '/dashboard');

export default function NotificationSoundController() {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid ?? null;
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const showToast = useCallback((t) => {
    if (!t?.title && !t?.body) return;
    setToast({ ...t, key: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  // Account lifecycle: prepare audio, unlock on first real gesture, clean up on sign-out.
  useEffect(() => {
    if (!uid) return undefined;
    notificationHub.setUser(uid);
    notificationSound.preload();
    const offUnlock = notificationSound.unlockOnFirstGesture();
    return () => {
      offUnlock();
      clearTimeout(timer.current);
      notificationSound.dispose();
      notificationHub.setUser(null);
    };
  }, [uid]);

  // 1. Preferences (live).
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        const settings = snap.data()?.settings || {};
        const enabled = settings.notificationSoundEnabled !== false; // default ON
        notificationSound.setEnabled(enabled);
        notificationHub.setPrefs({ soundEnabled: enabled, settings });
      },
      () => { /* keep defaults; sound is optional */ },
    );
  }, [uid]);

  // 2. Notification documents: only ones that appear AFTER the initial load are "new".
  useEffect(() => {
    if (!uid) return undefined;
    const sessionStart = notificationHub.sessionStart;
    let initial = true;
    const q = query(collection(db, 'notifications'), where('userId', '==', uid), where('read', '==', false));
    return onSnapshot(
      q,
      (snap) => {
        const added = snap.docChanges().filter((c) => c.type === 'added');
        const live = [];
        for (const c of added) {
          const d = c.doc.data({ serverTimestamps: 'estimate' });
          const gk = groupKeyFor({ kind: d.kind, taskId: d.taskId });
          const ownWrite = c.doc.metadata.hasPendingWrites; // written by this very app just now
          const created = toMs(d.createdAt);
          const isHistory = !ownWrite && (initial || (created != null && created < sessionStart - STALE_MS));
          if (isHistory || d.pushStatus === 'grouped') { notificationHub.markSeen(c.doc.id, gk); continue; }
          live.push({ id: c.doc.id, gk, d });
        }
        if (!snap.metadata.fromCache) initial = false; // cached first paint is not "the first server snapshot"
        live.forEach(async ({ id, gk, d }) => {
          const r = await notificationHub.handle({ id, groupKey: gk, kind: d.kind, source: 'firestore' });
          if (r.accepted) showToast({ title: d.title, body: d.body, url: d.url });
        });
      },
      (err) => console.warn('[notification-sound] listener stopped:', err?.code || 'error'),
    );
  }, [uid, showToast]);

  // 3. Foreground push relay (same notification id as the document => deduped by the hub).
  useEffect(() => {
    if (!uid) return undefined;
    return onForegroundPush(async (data) => {
      const id = data.notificationId || `push:${data.kind || 'msg'}:${data.title || ''}:${Math.floor(Date.now() / 60000)}`;
      const r = await notificationHub.handle({ id, kind: data.kind, source: 'push' });
      if (r.accepted) showToast({ title: data.title, body: data.body, url: data.url });
    });
  }, [uid, showToast]);

  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-3 top-[calc(4.5rem+env(safe-area-inset-top))] z-[60] flex justify-center sm:inset-x-auto sm:right-4 sm:justify-end">
      <div
        key={toast.key}
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-line bg-card p-3 shadow-lg"
        style={{ animation: 'slideUp 0.25s ease-out' }}
      >
        <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
          <MdNotificationsActive className="text-base" aria-hidden="true" />
        </span>
        <button
          type="button"
          onClick={() => { setToast(null); navigate(safePath(toast.url)); }}
          className="min-w-0 flex-1 text-left"
        >
          <span className="block break-words text-sm font-bold text-ink">{toast.title}</span>
          {toast.body && <span className="mt-0.5 block break-words text-xs text-muted">{toast.body}</span>}
        </button>
        <button
          type="button"
          onClick={() => setToast(null)}
          aria-label="Dismiss notification"
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-muted hover:bg-subtle"
        >
          <MdClose className="text-base" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
