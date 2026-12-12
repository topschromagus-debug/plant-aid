import test from 'node:test';
import assert from 'node:assert/strict';
import { createSoundService, NOTIFICATION_SOUND_URL } from '../src/service/notificationSound.js';
import { createNotificationHub, groupKeyFor, categoryAllows, newlyDueReminders, BURST_GAP_MS } from '../src/service/notificationHub.js';

// ── fakes ───────────────────────────────────────────────────
function fakeAudio({ playError = null, failOnce = null } = {}) {
  const handlers = {};
  const a = {
    plays: 0, muted: false, currentTime: 0, volume: 1, src: '', paused: true,
    addEventListener(n, fn) { (handlers[n] ||= []).push(fn); },
    emit(n) { (handlers[n] || []).forEach((f) => f()); },
    load() {},
    removeAttribute() {},
    pause() { a.paused = true; a.emit('pause'); },
    async play() {
      const err = playError || (failOnce && failOnce.shift());
      if (err) { const e = new Error(err); e.name = err; throw e; }
      a.plays += a.muted ? 0 : 1;
      a.paused = false; a.emit('playing');
    },
  };
  return a;
}
const memStore = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };

test('asset URL has no /public prefix and points at the real mp3', () => {
  assert.equal(NOTIFICATION_SOUND_URL, '/notification/notification_sound.mp3');
});

// ── sound service ───────────────────────────────────────────
test('plays once, then reports busy while playing (no overlap)', async () => {
  const el = fakeAudio();
  const s = createSoundService({ createAudio: () => el });
  assert.equal(await s.play(), 'played');
  assert.equal(await s.play(), 'busy');
  assert.equal(el.plays, 1);
  el.emit('ended');
  assert.equal(await s.play(), 'played');
});

test('disabled blocks automatic play but not an explicit preview; disabling stops playback', async () => {
  const el = fakeAudio();
  const s = createSoundService({ createAudio: () => el });
  await s.play();
  s.setEnabled(false);
  assert.equal(el.paused, true);
  assert.equal(s.getState().playing, false);
  assert.equal(await s.play(), 'disabled');
  assert.equal(await s.play({ force: true }), 'played');
});

test('autoplay refusal is remembered and not retried until a user action', async () => {
  const el = fakeAudio({ failOnce: ['NotAllowedError'] });
  const s = createSoundService({ createAudio: () => el });
  assert.equal(await s.play(), 'blocked');
  assert.equal(s.getState().blocked, true);
  assert.equal(await s.play(), 'blocked'); // no second attempt
  assert.equal(await s.play({ force: true }), 'played'); // explicit gesture clears it
  assert.equal(s.getState().blocked, false);
});

test('missing/corrupt file is handled without throwing', async () => {
  const el = fakeAudio({ playError: 'NotSupportedError' });
  const s = createSoundService({ createAudio: () => el });
  assert.equal(await s.play(), 'unavailable');
  assert.equal(await s.play(), 'unavailable');
  const el2 = fakeAudio();
  const s2 = createSoundService({ createAudio: () => el2 });
  s2.preload();
  el2.emit('error');
  assert.equal(await s2.play(), 'unavailable');
  // an explicit preview retries (the failure may have been transient) and recovers
  assert.equal(await s2.play({ force: true }), 'played');
  assert.equal(s2.getState().unavailable, false);
});

test('no Audio available => unsupported, never throws', async () => {
  const s = createSoundService({ createAudio: () => null });
  assert.equal(await s.play(), 'unsupported');
});

test('unlock primes playback silently', async () => {
  const el = fakeAudio();
  const s = createSoundService({ createAudio: () => el });
  assert.equal(await s.unlock(), true);
  assert.equal(el.plays, 0); // muted priming is not an audible play
  assert.equal(el.muted, false);
  assert.equal(s.getState().unlocked, true);
});

// ── hub ─────────────────────────────────────────────────────
function setup({ enabled = true } = {}) {
  let t = 1_000_000;
  const el = fakeAudio();
  const sound = createSoundService({ createAudio: () => el });
  const storage = memStore();
  const hub = createNotificationHub({ sound, storage, now: () => t });
  hub.setUser('u1');
  hub.setPrefs({ soundEnabled: enabled, settings: {} });
  const advance = (ms) => { t += ms; };
  const finish = () => el.emit('ended');
  return { hub, el, sound, storage, advance, finish, now: () => t };
}

test('new notification plays when enabled', async () => {
  const { hub, el } = setup();
  const r = await hub.handle({ id: 'a1', kind: 'rain_expected' });
  assert.deepEqual([r.accepted, r.reason], [true, 'played']);
  assert.equal(el.plays, 1);
});

test('sound disabled: accepted silently, nothing plays', async () => {
  const { hub, el } = setup({ enabled: false });
  const r = await hub.handle({ id: 'a1', kind: 'task_due' });
  assert.deepEqual([r.accepted, r.reason], [true, 'sound_off']);
  assert.equal(el.plays, 0);
});

test('duplicate from another channel (same id) never plays twice', async () => {
  const { hub, el, advance, finish } = setup();
  await hub.handle({ id: 'task_due__t1__d9', kind: 'task_due', source: 'firestore' });
  finish(); advance(10_000);
  const r = await hub.handle({ id: 'task_due__t1__d9', kind: 'task_due', source: 'push' });
  assert.equal(r.reason, 'duplicate');
  assert.equal(el.plays, 1);
});

test('local timer and server notification for the same task share a group key', async () => {
  const { hub, el, advance, finish } = setup();
  await hub.handle({ id: 'reminder:t1', groupKey: groupKeyFor({ kind: 'task_due', taskId: 't1' }), kind: 'task_due', source: 'reminder' });
  finish(); advance(60_000);
  const r = await hub.handle({ id: 'task_due__t1__d9', groupKey: groupKeyFor({ kind: 'task_due', taskId: 't1' }), kind: 'task_due', source: 'firestore' });
  assert.equal(r.reason, 'duplicate');
  assert.equal(el.plays, 1);
  assert.equal(groupKeyFor({ kind: 'task_overdue', taskId: 't1' }), 'task:t1:overdue');
  assert.equal(groupKeyFor({ kind: 'rain_expected' }), null);
});

test('a burst makes one sound; the rest are still accepted', async () => {
  const { hub, el } = setup();
  const rs = [];
  for (const id of ['n1', 'n2', 'n3']) rs.push(await hub.handle({ id, kind: 'plant_health' }));
  assert.equal(el.plays, 1);
  assert.deepEqual(rs.map((r) => r.accepted), [true, true, true]);
  assert.equal(rs[1].reason, 'throttled');
});

test('after the burst gap a new notification sounds again', async () => {
  const { hub, el, advance, finish } = setup();
  await hub.handle({ id: 'n1', kind: 'plant_health' });
  finish(); advance(BURST_GAP_MS + 1);
  await hub.handle({ id: 'n2', kind: 'plant_health' });
  assert.equal(el.plays, 2);
});

test('history marked seen (initial snapshot) never sounds, and survives a "refresh"', async () => {
  const { hub, el, storage, sound, now } = setup();
  hub.markSeen('old1', 'old2');
  assert.equal((await hub.handle({ id: 'old1', kind: 'task_due' })).reason, 'duplicate');
  // a fresh page load = new hub on the same storage
  const hub2 = createNotificationHub({ sound, storage, now });
  hub2.setUser('u1');
  assert.equal((await hub2.handle({ id: 'old2', kind: 'task_due' })).reason, 'duplicate');
  assert.equal(el.plays, 0);
});

test('a second tab (shared storage) does not repeat the sound', async () => {
  const { hub, el, storage, now, advance, finish } = setup();
  await hub.handle({ id: 'x', kind: 'weather_alert' });
  finish(); advance(10_000);
  const el2 = fakeAudio();
  const tab2 = createNotificationHub({ sound: createSoundService({ createAudio: () => el2 }), storage, now });
  tab2.setUser('u1');
  assert.equal((await tab2.handle({ id: 'x', kind: 'weather_alert' })).reason, 'duplicate');
  assert.equal(el.plays + el2.plays, 1);
});

test('category switched off: not accepted, no sound; other categories unaffected', async () => {
  const { hub, el } = setup();
  hub.setPrefs({ settings: { weatherAlerts: false } });
  assert.equal((await hub.handle({ id: 'w1', kind: 'weather_alert' })).reason, 'category_off');
  assert.equal(el.plays, 0);
  assert.equal(categoryAllows({ weatherAlerts: false }, 'weather_alert'), false);
  assert.equal(categoryAllows({ weatherAlerts: false }, 'plant_health'), true);
  assert.equal(categoryAllows({}, 'something_new'), true);
});

test('a playback failure never breaks acceptance', async () => {
  const el = fakeAudio({ playError: 'NotAllowedError' });
  const sound = createSoundService({ createAudio: () => el });
  const hub = createNotificationHub({ sound, storage: memStore(), now: () => 1_000_000 });
  hub.setUser('u1');
  const r = await hub.handle({ id: 'z', kind: 'task_overdue' });
  assert.equal(r.accepted, true);
  assert.equal(r.reason, 'blocked');
});

test('no user (signed out): nothing is accepted or played', async () => {
  const { hub, el } = setup();
  hub.setUser(null);
  assert.equal((await hub.handle({ id: 'q', kind: 'task_due' })).reason, 'no_user');
  assert.equal(el.plays, 0);
});

test('only tasks that become due while the app is open are candidates', () => {
  const now = 10_000_000;
  const mk = (id, due) => ({ id, reminderDate: new Date(due) });
  const list = [
    mk('old', now - 3_600_000),          // due an hour ago: existing, silent
    mk('justBeforeStart', now - 60_000), // due before this session started: silent
    mk('fresh', now - 30_000),           // crossed due time during the session
    mk('future', now + 60_000),
    { ...mk('done', now - 10_000), completed: true },
  ];
  const ids = newlyDueReminders(list, { now, sessionStart: now - 45_000 }).map((r) => r.id);
  assert.deepEqual(ids, ['fresh']);
});

test('local timer path plays once for a newly due task and not again on re-check', async () => {
  const { hub, el, now, advance, finish } = setup();
  const r = [{ id: 't9', reminderDate: new Date(now() + 1000) }];
  advance(2000);
  await hub.handleDueReminders(r);
  finish(); advance(60_000);
  await hub.handleDueReminders(r);
  assert.equal(el.plays, 1);
});
