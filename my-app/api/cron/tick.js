// GET|POST /api/cron/tick — the scheduled run (weather checks, schedule
// adjustments, due-task notifications, FCM dispatch).
//
// Protected by a shared secret: the caller must send
//   Authorization: Bearer <CRON_SECRET>
// Vercel Cron sends this header automatically when the CRON_SECRET
// environment variable is set; an external scheduler (GitHub Actions,
// cron-job.org) must send it explicitly. Without the secret the endpoint
// does nothing.

import { timingSafeEqual } from 'node:crypto';
import { send, secret } from '../_lib/http.js';
import { AdminConfigError } from '../_lib/firebaseAdmin.js';
import { createAdminStore, createPushSender } from '../_lib/store.js';
import { runTick, fetchCellWeather } from '../_lib/tick.js';

export function authorizedCron(header, expected) {
  if (!expected || expected.length < 16) return false;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const a = Buffer.from(header.slice(7).trim());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res, deps = {}) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'method_not_allowed' });
  }
  const expected = (process.env.CRON_SECRET || '').trim();
  if (!expected || expected.length < 16) return send(res, 503, { error: 'cron_not_configured' });
  if (!authorizedCron(req.headers.authorization, expected)) return send(res, 401, { error: 'unauthorized' });

  const apiKey = secret('WEATHER_API_KEY', 'VITE_WEATHER_API');
  if (!apiKey && !deps.fetchWeather) return send(res, 503, { error: 'weather_not_configured' });

  try {
    const store = deps.store || createAdminStore();
    const push = deps.push || createPushSender();
    const fetchWeather = deps.fetchWeather || ((o) => fetchCellWeather({ ...o, apiKey }));
    const stats = await runTick({ store, push, fetchWeather, now: new Date(), log: (...a) => console.warn('[tick]', ...a) });
    return send(res, 200, { ok: true, stats });
  } catch (err) {
    if (err instanceof AdminConfigError) return send(res, 503, { error: 'admin_not_configured' });
    console.error('[tick] failed:', err?.message);
    return send(res, 500, { error: 'tick_failed' });
  }
}
