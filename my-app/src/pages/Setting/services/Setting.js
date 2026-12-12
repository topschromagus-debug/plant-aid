// ============================================================
// SettingsService.js
// Data layer for the PlantAid Settings & Weather Suite view.
// Reads and writes the users/{uid} Firestore document.
// ============================================================

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { db, auth } from '../../../firebase/firebase';


// ─────────────────────────────────────────────────────────────
// 1. FETCH USER PROFILE
// ─────────────────────────────────────────────────────────────

/**
 * Fetch the full user profile document.
 *
 * @param {string} uid
 * @returns {Promise<UserProfile|null>}
 *
 * UserProfile shape (mirrors Firestore schema):
 * {
 *   uid:       string,
 *   name:      string,
 *   email:     string,
 *   photoURL:  string,
 *   phone:     string,
 *   location:  string,
 *   createdAt: Timestamp,
 *   settings: {
 *     wateringReminders:  boolean,
 *     weatherAlerts:      boolean,
 *     weeklyDigest:       boolean,
 *     diseaseAlerts:      boolean,
 *     communityUpdates:   boolean,
 *     pushNotifications:  boolean,
 *   }
 * }
 */
export async function fetchUserProfile(uid) {
  if (!uid) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { uid: snap.id, ...snap.data() } : null;
}


// ─────────────────────────────────────────────────────────────
// 2. UPDATE PROFILE FIELDS
// ─────────────────────────────────────────────────────────────

/**
 * Update editable profile fields on the user document.
 * Only the fields passed are written (partial update).
 *
 * @param {string} uid
 * @param {{ name?: string, email?: string, phone?: string, location?: string }} updates
 * @returns {Promise<void>}
 */
export async function updateUserProfile(uid, updates) {
  if (!uid) throw new Error('No user ID provided.');
  const allowed = ['name', 'email', 'phone', 'location', 'photoURL'];
  const safe = Object.fromEntries(
    Object.entries(updates).filter(([k]) => allowed.includes(k)),
  );
  await updateDoc(doc(db, 'users', uid), safe);
}


// ─────────────────────────────────────────────────────────────
// 3. UPDATE NOTIFICATION SETTINGS
// ─────────────────────────────────────────────────────────────

/**
 * Update the nested `settings` map on the user document.
 * Uses Firestore dot-notation so other fields are untouched.
 *
 * @param {string} uid
 * @param {Partial<UserProfile['settings']>} settings
 * @returns {Promise<void>}
 */
export async function updateUserSettings(uid, settings) {
  if (!uid) throw new Error('No user ID provided.');

  // Build dot-notation keys: { 'settings.wateringReminders': true, … }
  const dotted = Object.fromEntries(
    Object.entries(settings).map(([k, v]) => [`settings.${k}`, v]),
  );

  await updateDoc(doc(db, 'users', uid), dotted);
}


// ─────────────────────────────────────────────────────────────
// 4. SIGN OUT
// ─────────────────────────────────────────────────────────────

/**
 * Sign the current user out of Firebase Auth.
 *
 * @returns {Promise<void>}
 */
export async function signOutUser() {
  await signOut(auth);
}


// ─────────────────────────────────────────────────────────────
// 5. AGGREGATE – single call that loads everything the screen needs
// ─────────────────────────────────────────────────────────────

/**
 * Load all data for the Settings screen.
 * Call this once on mount with the authenticated uid.
 *
 * @param {string} uid
 * @returns {Promise<SettingsScreenData>}
 *
 * SettingsScreenData shape:
 * {
 *   profile:  UserProfile | null,
 * }
 */
export async function loadSettingsData(uid) {
  const profile = await fetchUserProfile(uid);
  return { profile };
}


// ─────────────────────────────────────────────────────────────
// 6. DEFAULT SETTINGS  (used when user doc has no settings yet)
// ─────────────────────────────────────────────────────────────

export const DEFAULT_SETTINGS = {
  wateringReminders: true,
  weatherAlerts:     true,
  weeklyDigest:      false,
  diseaseAlerts:     true,
  communityUpdates:  false,
  pushNotifications: true,
  notificationSoundEnabled: true, // in-app sound while PlantAid is open; independent of push/in-app delivery
  // push categories (unset = on on the server)
  overdueReminders:   true,
  weatherAdjustments: true,
  heatAlerts:         true, // heat, hot-and-dry, strong sun
  humidityAlerts:     true,
  dailyWeatherSummary: false, // opt-in
  weatherCheckMinutes: 30, // how often the server checks weather + tasks for this account: 5 | 20 | 30 | 60
  progressReminders:  true,
  autoSaveScans:      true, // save every scanned plant to My Collection automatically
  scannerViewMode:    'auto', // camera view in the scanner: auto | fit | fill
  scannerProfile:     'auto', // last plant shape chosen in the scanner
};


// ─────────────────────────────────────────────────────────────
// 7. AUTO-SAVE SCANNED PLANTS PREFERENCE
//    Stored at users/{uid}.settings.autoSaveScans (same map as the other
//    toggles). A MISSING value means "enabled"; only an explicit `false`
//    disables it, so old accounts keep the default and an explicit choice is
//    never overwritten. A per-user localStorage mirror is only a fallback for
//    when the server cannot be reached.
// ─────────────────────────────────────────────────────────────

const mirrorKey = (uid) => `plantaid.autoSaveScans.${uid}`;

export function readAutoSaveMirror(uid) {
  try {
    const v = window.localStorage.getItem(mirrorKey(uid));
    return v === 'true' ? true : v === 'false' ? false : null;
  } catch { return null; }
}

function writeAutoSaveMirror(uid, value) {
  try { window.localStorage.setItem(mirrorKey(uid), String(value)); } catch { /* ignore */ }
}

/** Missing/undefined/null ⇒ true. Only an explicit false disables. */
export function resolveAutoSave(value) {
  return value !== false;
}

/**
 * Current preference, read from the backend so every device agrees.
 * Resolves to true/false. If the backend is unreachable it falls back to the
 * last confirmed value on this device, then to the default (enabled).
 */
export async function fetchAutoSavePreference(uid) {
  if (!uid) return true;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    const value = resolveAutoSave(snap.exists() ? snap.data()?.settings?.autoSaveScans : undefined);
    writeAutoSaveMirror(uid, value);
    return value;
  } catch (err) {
    console.warn('Auto-save preference unavailable, using last known value:', err?.message);
    return resolveAutoSave(readAutoSaveMirror(uid) ?? undefined);
  }
}

/** Persist the preference (merge: other settings and profile fields are untouched). */
export async function setAutoSavePreference(uid, enabled) {
  if (!uid) throw new Error('No user ID provided.');
  await setDoc(doc(db, 'users', uid), { settings: { autoSaveScans: !!enabled } }, { merge: true });
  writeAutoSaveMirror(uid, !!enabled);
}
