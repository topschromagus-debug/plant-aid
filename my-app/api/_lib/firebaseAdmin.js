// Firebase Admin (server only). Credentials come from the FIREBASE_SERVICE_ACCOUNT
// environment variable (the service-account JSON, raw or base64-encoded) and
// are never sent to the browser or logged.

import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

export class AdminConfigError extends Error {}

function readServiceAccount() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) throw new AdminConfigError('FIREBASE_SERVICE_ACCOUNT is not set');
  let text = raw;
  if (!raw.startsWith('{')) {
    try {
      text = Buffer.from(raw, 'base64').toString('utf8');
    } catch {
      throw new AdminConfigError('FIREBASE_SERVICE_ACCOUNT is not valid JSON or base64');
    }
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new AdminConfigError('FIREBASE_SERVICE_ACCOUNT is not valid JSON');
  }
  if (json.private_key) json.private_key = String(json.private_key).replace(/\\n/g, '\n');
  if (!json.project_id || !json.client_email || !json.private_key) {
    throw new AdminConfigError('FIREBASE_SERVICE_ACCOUNT is missing project_id, client_email or private_key');
  }
  return json;
}

let db;
export function getAdminDb() {
  if (db) return db;
  if (!getApps().length) initializeApp({ credential: cert(readServiceAccount()) });
  db = getFirestore();
  db.settings({ ignoreUndefinedProperties: true });
  return db;
}

export function getAdminMessaging() {
  getAdminDb(); // ensures the app is initialised
  return getMessaging();
}
