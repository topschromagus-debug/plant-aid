import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getDeviceDiagnostics, getServerPushStatus, enablePush, disablePush, hasLocalToken,
  sendTestPush, sendDelayedTestPush, sendWeatherTestPush, confirmTest, onForegroundPush,
} from '../../../service/pushClient';

const TONE = {
  ok: 'bg-emerald-500',
  warn: 'bg-amber-500',
  bad: 'bg-red-500',
  idle: 'bg-[#c8c5ca]',
};

const clock = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '');

/** Every row is derived from what the browser / server actually reported; nothing is assumed. */
function buildRows(diag, server, registered) {
  const rows = [];
  rows.push({ label: 'Browser compatibility', ...(diag.supported ? { tone: 'ok', text: 'Supported' } : { tone: 'bad', text: diag.needsInstall ? 'Add to Home Screen first' : 'Unsupported' }) });
  rows.push({ label: 'Notification permission', ...({
    granted: { tone: 'ok', text: 'Granted' },
    denied: { tone: 'bad', text: 'Denied' },
    default: { tone: 'warn', text: 'Required' },
  }[diag.permission] || { tone: 'idle', text: 'Unavailable' }) });
  rows.push({ label: 'Secure browsing context', ...(diag.secure ? { tone: 'ok', text: 'Available' } : { tone: 'bad', text: 'Unavailable' }) });
  rows.push({ label: 'Service worker', ...({
    active: { tone: 'ok', text: 'Active' },
    registering: { tone: 'warn', text: 'Registering' },
    failed: { tone: 'bad', text: 'Failed' },
  }[diag.worker] || { tone: 'bad', text: 'Not running' }) });
  const subOk = diag.subscribed && registered && server?.deviceRegistered !== false;
  rows.push({ label: 'Push subscription', ...(subOk
    ? { tone: 'ok', text: 'Registered' }
    : diag.subscribed || registered ? { tone: 'warn', text: 'Needs registration' } : { tone: 'idle', text: 'Not registered' }) });
  let serverRow = { tone: 'idle', text: 'Not checked' };
  if (server) {
    if (server.service !== 'available') serverRow = { tone: 'bad', text: 'Unavailable' };
    else if (server.pushReady === false) serverRow = { tone: 'bad', text: server.pushProblems?.length ? `Unavailable: ${server.pushProblems.join('; ')}` : 'Unavailable (keys missing)' };
    else serverRow = { tone: 'ok', text: 'Available' };
  }
  rows.push({ label: 'Server notification service', ...serverRow });
  return rows;
}

function describeTest(t) {
  if (!t) return { tone: 'idle', text: 'No test yet' };
  const at = clock(t.requestedAt);
  const notes = [];
  if (t.receivedAt) notes.push('PlantAid received it');
  if (t.openedAt) notes.push('you opened it');
  if (t.confirmedAt) notes.push('you confirmed it appeared');
  if (t.notReceivedAt) notes.push('you reported it did not arrive');
  const extra = notes.length ? ` · ${notes.join(', ')}` : '';
  switch (t.status) {
    case 'scheduled': return { tone: 'warn', text: `Scheduled for ${clock(t.dueAt)}` };
    case 'submitting': case 'submitted': return { tone: 'warn', text: `Sending (${at})` };
    case 'accepted_by_push_service': return { tone: t.notReceivedAt ? 'bad' : t.confirmedAt || t.receivedAt ? 'ok' : 'warn', text: `Sent to the push service at ${clock(t.acceptedAt || t.requestedAt)} · device delivery ${t.confirmedAt || t.receivedAt ? 'confirmed' : 'not confirmed'}${extra}` };
    case 'skipped_pref': return { tone: 'warn', text: 'Skipped: push is switched off in your settings' };
    case 'expired': return { tone: 'bad', text: `Did not run (${at}). The server stopped before the due time.` };
    case 'failed': return { tone: 'bad', text: `Failed at ${at} (${t.failedCode || 'unknown'})` };
    default: return { tone: 'idle', text: t.status };
  }
}

export default function PushPanel({ uid }) {
  const [diag, setDiag] = useState(null);
  const [server, setServer] = useState(null);
  const [busy, setBusy] = useState(null); // 'enable' | 'off' | 'test' | 'delayed' | 'refresh'
  const [msg, setMsg] = useState(null);
  const [delay, setDelay] = useState(30);
  const [cool, setCool] = useState(false);
  const [scenario, setScenario] = useState('forecast');
  const coolTimer = useRef(null);
  const registered = hasLocalToken(uid);

  const refresh = useCallback(async () => {
    const [d, s] = await Promise.all([getDeviceDiagnostics(), registeredSafe(getServerPushStatus)]);
    setDiag(d);
    setServer(s);
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => { if (alive) refresh(); }); // browser/server status is external state: read it after mount
    return () => { alive = false; };
  }, [refresh]);

  // The app itself saw a test arrive while it was open: record it.
  useEffect(() => onForegroundPush((m) => {
    if (m.testId) { confirmTest(m.testId, 'received').then(() => refresh()); }
  }), [refresh]);

  useEffect(() => () => clearTimeout(coolTimer.current), []);

  const startCooldown = () => {
    setCool(true);
    clearTimeout(coolTimer.current);
    coolTimer.current = setTimeout(() => setCool(false), (server?.cooldownMs || 15000));
  };

  const run = async (name, fn) => {
    setBusy(name);
    setMsg(null);
    try {
      const r = await fn();
      if (r) setMsg({ ok: r.ok, text: r.message });
      return r;
    } catch {
      setMsg({ ok: false, text: 'Something went wrong. Please try again.' });
      return null;
    } finally {
      await refresh();
      setBusy(null);
    }
  };

  const onEnable = () => run('enable', () => enablePush(uid));
  const onOff = () => run('off', async () => { await disablePush(); return { ok: true, message: 'This device will no longer receive push notifications.' }; });
  const onTest = () => run('test', async () => { const r = await sendTestPush(); if (r.test) startCooldown(); return r; });
  const onDelayed = () => run('delayed', async () => { const r = await sendDelayedTestPush(delay); if (r.ok) startCooldown(); return r; });
  const onWeather = () => run('weather', async () => { const r = await sendWeatherTestPush(scenario); if (r.test) startCooldown(); return r; });
  const onAnswer = (event) => run('refresh', async () => { await confirmTest(server.lastTest.id, event); return { ok: true, message: event === 'confirmed' ? 'Thanks, noted.' : 'Noted. See the tips below to find the cause.' }; });

  if (!diag) {
    return <div className="mb-3 rounded-2xl border border-[#c8c5ca]/40 bg-[#f4f2fd] p-3 text-xs text-[#47464a]" role="status">Checking this device…</div>;
  }

  const rows = buildRows(diag, server, registered);
  const test = describeTest(server?.lastTest);
  const canUse = diag.supported && diag.permission === 'granted' && diag.worker === 'active' && diag.subscribed && registered && server?.deviceRegistered !== false;
  const delays = server?.delays?.length ? server.delays : [15, 30, 45];
  const lastIsAccepted = server?.lastTest?.status === 'accepted_by_push_service';
  const answered = server?.lastTest?.confirmedAt || server?.lastTest?.notReceivedAt;
  const blockedByPlatform = !diag.supported || diag.permission === 'denied';
  const anyBusy = busy !== null;

  return (
    <section className="mb-3 rounded-2xl border border-[#c8c5ca]/40 bg-[#f4f2fd] p-3" aria-labelledby="push-panel-title">
      <h3 id="push-panel-title" className="text-sm font-semibold text-black">Push on this device</h3>

      <dl className="mt-2 space-y-1.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-start justify-between gap-3 text-xs">
            <dt className="min-w-0 text-[#47464a]">{r.label}</dt>
            <dd className="flex min-w-0 flex-shrink-0 items-center gap-1.5 text-right font-semibold text-black">
              <span aria-hidden="true" className={`h-2 w-2 flex-shrink-0 rounded-full ${TONE[r.tone]}`} />
              <span className="break-words">{r.text}</span>
            </dd>
          </div>
        ))}
        <div className="flex flex-col gap-0.5 text-xs">
          <dt className="text-[#47464a]">Last test notification</dt>
          <dd className="flex items-start gap-1.5 font-semibold text-black">
            <span aria-hidden="true" className={`mt-1 h-2 w-2 flex-shrink-0 rounded-full ${TONE[test.tone]}`} />
            <span className="min-w-0 break-words">{test.text}</span>
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap gap-2">
        {!blockedByPlatform && !canUse && (
          <button onClick={onEnable} disabled={anyBusy} className="rounded-xl bg-[#1b6b51] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">
            {busy === 'enable' ? 'Registering…' : diag.subscribed || registered ? 'Retry device registration' : 'Enable push on this device'}
          </button>
        )}
        {diag.permission === 'denied' && (
          <p className="text-xs text-[#47464a]">Notifications are blocked. Open your browser or phone settings for this site, allow notifications, then refresh the status.</p>
        )}
        {diag.needsInstall && <p className="text-xs text-[#47464a]">On iPhone/iPad, add PlantAid to the Home Screen and open it from there.</p>}
        <button onClick={() => run('refresh', async () => null)} disabled={anyBusy} className="rounded-xl border border-[#c8c5ca] px-3 py-1.5 text-xs font-semibold text-[#47464a] disabled:opacity-50">
          {busy === 'refresh' ? 'Refreshing…' : 'Refresh status'}
        </button>
        {(registered || diag.subscribed) && (
          <button onClick={onOff} disabled={anyBusy} className="rounded-xl border border-[#c8c5ca] px-3 py-1.5 text-xs font-semibold text-[#47464a] disabled:opacity-50">Turn off on this device</button>
        )}
      </div>

      {canUse && (
        <div className="mt-3 space-y-2 border-t border-[#c8c5ca]/40 pt-3">
          <button onClick={onTest} disabled={anyBusy || cool} className="rounded-xl bg-[#1b6b51] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">
            {busy === 'test' ? 'Sending…' : cool ? 'Please wait a moment…' : 'Send Test Notification'}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="push-delay" className="text-xs text-[#47464a]">Background test in</label>
            <select id="push-delay" value={delay} onChange={(e) => setDelay(Number(e.target.value))} disabled={anyBusy} className="rounded-lg border border-[#c8c5ca] bg-white px-2 py-1 text-xs text-black">
              {delays.map((s) => <option key={s} value={s}>{s} seconds</option>)}
            </select>
            <button onClick={onDelayed} disabled={anyBusy || cool || server?.lastTest?.status === 'scheduled'} className="rounded-xl border border-[#1b6b51] px-3 py-1.5 text-xs font-bold text-[#1b6b51] disabled:opacity-50">
              {busy === 'delayed' ? 'Scheduling…' : 'Send Delayed Test Notification'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="push-weather" className="text-xs text-[#47464a]">Weather alert test</label>
            <select id="push-weather" value={scenario} onChange={(e) => setScenario(e.target.value)} disabled={anyBusy} className="rounded-lg border border-[#c8c5ca] bg-white px-2 py-1 text-xs text-black">
              <option value="sunny">Sunny weather</option>
              <option value="heat">High temperature</option>
              <option value="extreme_heat">Extreme heat</option>
              <option value="hot_dry">Hot and dry</option>
              <option value="low_humidity">Low humidity</option>
              <option value="high_humidity">High humidity</option>
              <option value="forecast">Rain expected</option>
              <option value="unexpected">Unexpected rain</option>
              <option value="heavy_rain">Heavy rainfall</option>
              <option value="wind">Strong winds</option>
              <option value="severe">Severe weather</option>
              <option value="cold">Low temperature</option>
              <option value="recovery">Weather recovery</option>
              <option value="summary">Daily summary</option>
            </select>
            <button onClick={onWeather} disabled={anyBusy || cool} className="rounded-xl border border-[#1b6b51] px-3 py-1.5 text-xs font-bold text-[#1b6b51] disabled:opacity-50">
              {busy === 'weather' ? 'Sending…' : 'Test Weather Notification'}
            </button>
          </div>
          <p className="text-[11px] text-[#47464a]">The weather test only sends a labelled sample alert. It does not change your care schedule or create weather data.</p>
          <p className="text-[11px] text-[#47464a]">The delayed test is sent by our server, so you can close PlantAid or lock your phone and see whether it still arrives.</p>
        </div>
      )}

      {lastIsAccepted && !answered && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#c8c5ca]/40 pt-3">
          <span className="text-xs text-[#47464a]">Did the notification appear on your device?</span>
          <button onClick={() => onAnswer('confirmed')} disabled={anyBusy} className="rounded-xl border border-[#1b6b51] px-3 py-1 text-xs font-semibold text-[#1b6b51] disabled:opacity-50">Yes, I got it</button>
          <button onClick={() => onAnswer('not_received')} disabled={anyBusy} className="rounded-xl border border-[#c8c5ca] px-3 py-1 text-xs font-semibold text-[#47464a] disabled:opacity-50">No</button>
        </div>
      )}

      {server?.lastTest?.notReceivedAt && (
        <p className="mt-2 text-xs text-[#47464a]">If nothing arrived: check that notifications are allowed for this browser in your phone settings, that Do Not Disturb and battery saver are off, and that the browser is not force-stopped.</p>
      )}

      {msg && <p role="status" className={`mt-2 break-words text-xs ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}
      <p className="mt-2 text-[10px] text-[#47464a]/70">Weather checks run on our server using your saved location, rounded to about 1 km. A push service accepting a message does not guarantee your phone shows it; delivery depends on your device and network.</p>
    </section>
  );
}

async function registeredSafe(fn) {
  try { return await fn(); } catch { return { service: 'unavailable' }; }
}
