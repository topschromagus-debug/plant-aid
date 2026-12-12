// ============================================================
// notificationSound.js — the ONE place that plays PlantAid's notification sound.
//
// - One shared <audio> element (lazy, preloaded), never one per notification.
// - Never overlaps: if the sound is still playing, a new request is dropped.
// - Respects the user's preference (`enabled`); an explicit preview can force it.
// - Browser autoplay rules are respected, not bypassed: the first real user
//   gesture "unlocks" playback; if the browser still refuses, we remember that
//   (`blocked`) and stop trying until the user taps something / Preview.
// - Every failure is swallowed into a status value: sound problems must never
//   interrupt notifications or the app.
//
// Foreground only. A closed/background app shows a native notification whose
// sound is controlled by the browser/OS (a service worker cannot play an MP3).
// ============================================================

const BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
// public/notification/notification_sound.mp3 is served from the site root (no "/public").
export const NOTIFICATION_SOUND_URL = `${BASE.replace(/\/$/, '')}/notification/notification_sound.mp3`;

const DEFAULT_VOLUME = 0.8;

/** @typedef {'played'|'disabled'|'blocked'|'unavailable'|'busy'|'unsupported'} PlayResult */

export function createSoundService({
  src = NOTIFICATION_SOUND_URL,
  createAudio = () => (typeof Audio !== 'undefined' ? new Audio() : null),
} = {}) {
  let audio = null;
  let state = { enabled: true, unlocked: false, blocked: false, unavailable: false, playing: false };
  const listeners = new Set();

  const set = (patch) => {
    const next = { ...state, ...patch };
    if (Object.keys(patch).every((k) => state[k] === next[k])) return;
    state = next; // new object each change => safe for useSyncExternalStore
    listeners.forEach((fn) => { try { fn(); } catch { /* listener errors are not ours */ } });
  };

  function ensureAudio() {
    if (audio) return audio;
    let el;
    try { el = createAudio(); } catch { el = null; }
    if (!el) { set({ unavailable: true }); return null; }
    el.preload = 'auto';
    el.volume = DEFAULT_VOLUME;
    el.addEventListener?.('playing', () => set({ playing: true }));
    el.addEventListener?.('pause', () => set({ playing: false }));
    el.addEventListener?.('ended', () => set({ playing: false }));
    // Missing or corrupt file: remember it quietly, never throw.
    el.addEventListener?.('error', () => set({ unavailable: true, playing: false }));
    el.src = src;
    try { el.load?.(); } catch { /* preload is best effort */ }
    audio = el;
    return el;
  }

  /** Start loading the file early so the first notification plays without delay. */
  function preload() { ensureAudio(); }

  /** Must be called from a real user gesture. Primes playback so later automatic sounds are allowed. */
  async function unlock() {
    if (state.unlocked) return true;
    const el = ensureAudio();
    if (!el) return false;
    try {
      el.muted = true; // inaudible priming; the permission is what we are after
      await el.play();
      el.pause();
      el.currentTime = 0;
      el.muted = false;
      set({ unlocked: true, blocked: false });
      return true;
    } catch (err) {
      el.muted = false;
      if (err?.name === 'NotAllowedError') set({ blocked: true });
      return false;
    }
  }

  /**
   * @param {{force?: boolean}} [opts] force = explicit user action (Preview): ignores the on/off preference.
   * @returns {Promise<PlayResult>}
   */
  async function play({ force = false } = {}) {
    if (!force && !state.enabled) return 'disabled';
    const el = ensureAudio();
    if (!el) return 'unsupported';
    if (state.unavailable) {
      if (!force) return 'unavailable';
      // Explicit user action: the earlier failure may have been transient (offline). Reload once and try again.
      set({ unavailable: false });
      try { el.load?.(); } catch { /* ignore */ }
    }
    if (state.playing) return 'busy'; // let the current sound finish; never stack
    if (state.blocked && !force) return 'blocked'; // do not hammer a browser that said no
    try {
      el.currentTime = 0;
      await el.play();
      set({ blocked: false, unlocked: true });
      return 'played';
    } catch (err) {
      if (err?.name === 'NotAllowedError') { set({ blocked: true }); return 'blocked'; }
      if (err?.name === 'AbortError') return 'busy'; // interrupted by stop()/another load: not a failure
      set({ unavailable: true });
      return 'unavailable';
    }
  }

  function stop() {
    if (!audio) return;
    try { audio.pause(); audio.currentTime = 0; } catch { /* ignore */ }
    set({ playing: false });
  }

  /** Turning the sound off also silences whatever is playing right now. */
  function setEnabled(enabled) {
    const on = enabled !== false;
    if (!on) stop();
    set({ enabled: on });
  }

  /** Free the audio element (sign-out / teardown). Preference state is kept. */
  function dispose() {
    stop();
    if (audio) {
      try { audio.removeAttribute?.('src'); audio.load?.(); } catch { /* ignore */ }
    }
    audio = null;
    set({ unlocked: false, blocked: false, unavailable: false, playing: false });
  }

  function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  const getState = () => state;

  /** Prime playback on the first real tap/key press anywhere in the app. Returns a cleanup. */
  function unlockOnFirstGesture(target = typeof document !== 'undefined' ? document : null) {
    if (!target) return () => {};
    const events = ['pointerdown', 'keydown', 'touchend'];
    const handler = async () => {
      const ok = await unlock();
      if (ok) off();
    };
    const off = () => events.forEach((e) => target.removeEventListener(e, handler, true));
    events.forEach((e) => target.addEventListener(e, handler, { capture: true, passive: true }));
    return off;
  }

  return { preload, unlock, play, stop, setEnabled, dispose, subscribe, getState, unlockOnFirstGesture };
}

/** Shared app-wide instance. */
export const notificationSound = createSoundService();
