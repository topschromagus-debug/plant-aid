# Deployment, setup and verification status

## 1. What changed in the architecture

Stays: React, Firebase Auth, Firestore, Vercel serverless functions, Plant.id, Gemini, OpenWeatherMap.

New serverless functions (plain Node `(req, res)` handlers like `api/youtube.js`):

| Function | Purpose |
|----------|---------|
| `api/gemini.js` | Gemini proxy; the key never reaches the browser |
| `api/plantid.js` | Plant.id proxy; 1–9 images, identical requests deduplicated for 15 s |
| `api/weather.js` | OpenWeatherMap proxy with a 10-minute cache per ~1 km cell |
| `api/push.js` | Native Web Push: VAPID public key, register / unregister device subscriptions, status, immediate + delayed test notification, plant-health notification |
| `api/cron/tick.js` | the scheduled run: weather checks, schedule adjustments, due/overdue notifications, Web Push dispatch |

That is **5 new functions + `youtube.js` = 6**, below the Vercel Hobby limit of 12. `api/_lib/*` are shared helpers, not functions.

**The browser no longer contains any third-party API key.** Previously `VITE_GEMINI_API_KEY`, `VITE_PLANT_ID_API_KEY` and `VITE_WEATHER_API` were compiled into the public JavaScript. They are now read only on the server. **Treat the old keys as exposed and rotate them** (Google AI Studio, Plant.id, OpenWeatherMap).

## 2. Environment variables

See `.env.example`. Server-only (Vercel → Project → Settings → Environment Variables, and `.env` for local `npm run dev`):

| Variable | Used by |
|----------|---------|
| `GEMINI_API_KEY` | `api/gemini.js` |
| `PLANT_ID_API_KEY` | `api/plantid.js` |
| `WEATHER_API_KEY` | `api/weather.js`, `api/cron/tick.js` |
| `YOUTUBE_API_KEY` | `api/youtube.js` (unchanged) |
| `FIREBASE_SERVICE_ACCOUNT` | Admin SDK (JSON or base64 of the JSON) for Firestore access by the API and the scheduled run (no Firebase Messaging is used) |
| `CRON_SECRET` | ≥ 16 random characters; protects `/api/cron/tick` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Web Push signing keys. Generate ONCE with `npx web-push generate-vapid-keys` and keep them on every deploy: changing them invalidates all registered devices. The private key is server-only. |
| `VAPID_SUBJECT` | contact URL for the push services, e.g. `https://your-app.vercel.app` |
| `PUSH_TEST_MAX_DELAY` (optional) | set to `60` to offer a 60 s delayed test; needs `api/push.js` `maxDuration` ≥ 60 on your plan |

The legacy `VITE_` names still work on the **server** as a fallback so a deploy does not break, but they must be removed from the Vercel environment once the new names are set (anything named `VITE_*` is exposed to the browser at build time).

## 3. Manual steps (cannot be done from code)

1. **Rotate** the Gemini, Plant.id and OpenWeatherMap keys; set the new ones as the server variables above; delete the `VITE_GEMINI_API_KEY`, `VITE_PLANT_ID_API_KEY`, `VITE_WEATHER_API` variables.
2. **Firebase service account**: Firebase console → Project settings → Service accounts → Generate new private key → paste the JSON (or its base64) into `FIREBASE_SERVICE_ACCOUNT`. Never commit it.
3. **Web Push keys**: run `npx web-push generate-vapid-keys` once, then set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` in Vercel (never commit them). Devices registered under the old FCM setup are dropped automatically; users tap **Enable push** again once.
4. **Deploy Firestore rules and indexes** (`firebase deploy --only firestore:rules,firestore:indexes` from `my-app/`). The rules were written from the collections the code uses; the rules currently deployed on your project were not visible, so **review `firestore.rules` and test them in the Rules Playground before deploying**. Existing documents that lack a `userId` (older `stageLogs`) are handled through the plant owner.
5. **Scheduler**: set the GitHub repository secrets `PLANTAID_URL` (e.g. `https://your-app.vercel.app`) and `CRON_SECRET` so `.github/workflows/plantaid-tick.yml` can call the endpoint every 30 minutes.

## 4. Scheduler: what is and is not true

- Vercel **Hobby** cron jobs run at most **once per day**. `vercel.json` keeps one daily run (22:00 UTC) only as a safety net.
- The 30-minute cadence comes from a **GitHub Actions** schedule (free) calling `/api/cron/tick` with `Authorization: Bearer $CRON_SECRET`. GitHub schedules are best-effort (delays of several minutes are normal) and are disabled after 60 days without repository activity. Alternatives: cron-job.org or a Vercel Pro cron.
- The endpoint is idempotent, a late or doubled run is harmless, and an in-Firestore lock (`system/cronLock`) prevents overlapping runs.
- **Not verified:** nobody has run the scheduler against the real Vercel deployment. Until a real run is observed (check `system` run records and the GitHub Actions log), do **not** assume background weather checks or background push work.

## 5. Push notifications: what is verified

Verified by automated tests with a fake store and a fake push sender (`tests/tick.test.js`, `tests/proxies.test.js`): idempotency, preference gating, dead-token removal, retries and giving up after 3 attempts, grouped bursts, no cross-account delivery, cancelled tasks never pushed, token registration bound to the verified user.

**Not verified (needs real devices and real Firebase):** that the push services (Chrome/Firefox/Apple) actually deliver to Chrome/Android/iOS, that the service-worker `push` handler displays the notification, that tapping it opens the right page, foreground handling on a real page, and behaviour with the browser closed. Known constraints: push works only in a production build/preview (not `vite dev`), over https; iPhone/iPad need the Home-Screen app (iOS 16.4+); FCM "accepted" is not proof of display.

Local (in-page) reminders still exist as a fallback **only** on devices that are not registered for push, so a registered device is never notified twice.

## 6. Photos

Firebase Storage is not used. A scan photo is stored as a compressed JPEG (≤ 900 px, typically 80–250 KB, hard cap 700 KB) in the `plantPhotos` collection, with a ~160 px thumbnail on the plant document. This is simple and works with the existing setup but Firestore is not designed for media: plan a move to object storage if photo volume grows.

## 7. Test and verification status

Automated: `npm test` (see the final report for the latest numbers), `npm run build`, `npx eslint .` (no new errors against the pre-existing baseline), `node scripts/eval-synthetic.mjs` (synthetic CV evaluation, not real-photo accuracy).

**Pending / not performed:** physical-device camera tests (iOS Safari, Android Chrome, desktop webcam), real-photo accuracy evaluation, real push delivery, the real scheduled run, Firestore rules emulator tests, and an end-to-end login-based browser smoke test of the new screens.
