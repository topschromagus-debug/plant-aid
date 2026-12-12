// Responsive layout audit: drives headless Chrome/Edge over the DevTools protocol (no dependencies).
//
//   node scripts/responsive-audit.mjs [--base http://localhost:5173] [--paths /auth/login,/auth/register]
//                                     [--out <dir>] [--only 360x640,390x844] [--themes light,dark] [--shots]
//
// For every page x viewport x theme it reports:
//   - horizontal page overflow (document wider than the viewport)
//   - elements sticking out of the viewport (excluding ones inside an intentional scroll container)
//   - overlapping interactive controls (buttons/links/inputs that are not nested in each other)
//   - controls smaller than 24px (WCAG minimum) on touch-size viewports
// It can only audit pages reachable without signing in unless the browser profile is already signed in.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return acc;
}, []));

const BASE = args.base || 'http://localhost:5173';
const PATHS = (args.paths || '/auth/login,/auth/register,/auth/forgot-password,/auth/reset-confirm,/no-such-page').split(',');
const THEMES = (args.themes || 'light,dark').split(',');
const OUT = args.out || path.join(os.tmpdir(), 'plantaid-responsive');
const VIEWPORTS = (args.only
  ? args.only.split(',')
  : ['320x568', '360x640', '360x800', '375x667', '390x844', '412x915', '430x932', '768x1024', '1024x768', '1366x768', '1920x1080']
).map((v) => { const [w, h] = v.split('x').map(Number); return { w, h }; });

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => fs.existsSync(p));
if (!CHROME) { console.error('No Chrome/Edge found'); process.exit(2); }

const PORT = 9400 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'plantaid-cdp-'));
fs.mkdirSync(OUT, { recursive: true });
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars=false', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('Chrome did not start');
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); }
    else listeners.forEach((fn) => fn(msg));
  };
  const opened = new Promise((r) => { ws.onopen = r; });
  return {
    opened,
    send: (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); }),
    on: (fn) => listeners.push(fn),
    close: () => ws.close(),
  };
}

// Runs inside the page.
const MEASURE = `(() => {
  const vw = document.documentElement.clientWidth;
  const doc = document.documentElement;
  const sel = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const c = (el.getAttribute('class') || '').split(/\\s+/).filter(Boolean).slice(0, 3).join('.');
    if (c) s += '.' + c;
    const t = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 30);
    return t ? s + ' "' + t + '"' : s;
  };
  const inScroller = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if ((o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') && p.scrollWidth > p.clientWidth + 1) return true;
      if (o === 'hidden' || o === 'clip') { const r = p.getBoundingClientRect(); if (r.right <= vw + 1 && r.left >= -1) return true; }
    }
    return false;
  };
  const out = [];
  document.querySelectorAll('body *').forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed' && cs.opacity === '0') return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    if ((r.right > vw + 1 || r.left < -1) && !inScroller(el)) out.push({ s: sel(el), l: Math.round(r.left), r: Math.round(r.right) });
  });
  const ctrls = [...document.querySelectorAll('button, a[href], input, select, textarea, [role=button], [role=switch]')]
    .filter((e) => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && e.type !== 'hidden'; });
  const overlaps = [];
  for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
    const a = ctrls[i], b = ctrls[j];
    if (a.contains(b) || b.contains(a)) continue;
    // An absolutely-positioned adornment inside the same field wrapper (e.g. a show-password eye) is intentional.
    if (a.parentElement === b.parentElement && (getComputedStyle(a).position === 'absolute' || getComputedStyle(b).position === 'absolute')) continue;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
    const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (w > 4 && h > 4) overlaps.push(sel(a) + '  <->  ' + sel(b));
  }
  // Inline links inside a sentence are exempt from the minimum target size (WCAG 2.2 SC 2.5.8).
  const inSentence = (e) => getComputedStyle(e).display === 'inline' && e.parentElement && e.parentElement.textContent.trim().length > e.textContent.trim().length + 8;
  const tiny = ctrls.filter((e) => { const r = e.getBoundingClientRect(); return (r.width < 24 || r.height < 24) && e.type !== 'checkbox' && e.type !== 'radio' && !inSentence(e); }).map(sel);
  return {
    vw, scrollW: doc.scrollWidth, overflowPx: Math.max(0, doc.scrollWidth - vw),
    offscreen: out.slice(0, 12), overlaps: overlaps.slice(0, 10), tiny: tiny.slice(0, 8), ctrlCount: ctrls.length,
    title: document.title, path: location.pathname,
  };
})()`;

const results = [];
try {
  const target = await getTarget();
  const cdp = connect(target.webSocketDebuggerUrl);
  await cdp.opened;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  for (const theme of THEMES) {
    // Applied before any page script runs, exactly like a returning user's saved preference.
    const { identifier } = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `try{localStorage.setItem('plantaid_theme','${theme}')}catch(e){}`,
    });
    for (const vp of VIEWPORTS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.w < 768 });
      for (const p of PATHS) {
        await cdp.send('Page.navigate', { url: BASE + p });
        await sleep(1800);
        const { result } = await cdp.send('Runtime.evaluate', { expression: MEASURE, returnByValue: true });
        const m = result.value;
        const row = { theme, viewport: `${vp.w}x${vp.h}`, page: p, landed: m.path, overflowPx: m.overflowPx, offscreen: m.offscreen, overlaps: m.overlaps, tiny: vp.w < 768 ? m.tiny : [] };
        results.push(row);
        if (args.shots) {
          const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
          fs.writeFileSync(path.join(OUT, `${theme}_${vp.w}x${vp.h}_${p.replace(/\W+/g, '_')}.png`), Buffer.from(shot.data, 'base64'));
        }
      }
    }
    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  }
  cdp.close();
} finally {
  chrome.kill();
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* windows may hold the lock briefly */ }
}

let problems = 0;
for (const r of results) {
  const bad = r.overflowPx > 0 || r.offscreen.length || r.overlaps.length;
  if (!bad && !r.tiny.length) continue;
  if (bad) problems++;
  console.log(`\n[${r.theme}] ${r.viewport} ${r.page}${r.landed !== r.page ? ` (landed on ${r.landed})` : ''}`);
  if (r.overflowPx > 0) console.log(`  horizontal overflow: +${r.overflowPx}px`);
  r.offscreen.forEach((o) => console.log(`  off-screen: ${o.s}  [${o.l}..${o.r}]`));
  r.overlaps.forEach((o) => console.log(`  overlap: ${o}`));
  if (r.tiny.length) console.log(`  small targets (<24px): ${r.tiny.join(' | ')}`);
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(`\n${results.length} checks, ${problems} with overflow/overlap. Report: ${path.join(OUT, 'results.json')}`);
process.exit(problems ? 1 : 0);
