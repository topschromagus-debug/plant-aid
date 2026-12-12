import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePlacement, resolveFit, cropRect, overlayToStage, stageToOverlay, overlayToVideo, overlayBoxStyle,
  keptFractionWhenCovering, visibleAspect, visibleAspectChanged,
} from '../src/algorithms/viewport.js';
import { SCAN_PROFILES, PROFILE_ORDER, guideRect, framingThresholds } from '../src/algorithms/scanProfiles.js';
import { buildAttempts, openCamera, classifyCameraError, isMirroredTrack, CAMERA_ERROR_KINDS } from '../src/scan/camera.js';
import { guideTone, analysisMatches } from '../src/scan/scanUi.js';
import { createFrameAnalyzer } from '../src/scan/frameAnalyzer.js';
import { texturedBg, drawPlant } from './helpers/synth.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

// ── placement ─────────────────────────────────────────────

test('contain: whole frame visible, letterboxed, nothing cropped', () => {
  const p = computePlacement({ w: 1920, h: 1080 }, { w: 400, h: 800 }, 'contain');
  near(p.visible.x, 0); near(p.visible.w, 1920); near(p.visible.h, 1080);
  assert.equal(p.cropped, false);
  assert.equal(p.letterboxed, true);
  near(p.display.width, 400); near(p.display.height, 225);
  near(p.display.top, (800 - 225) / 2);
});

test('cover: stage is fully used, frame is cropped symmetrically, aspect preserved', () => {
  const p = computePlacement({ w: 1920, h: 1080 }, { w: 400, h: 800 }, 'cover');
  assert.equal(p.cropped, true);
  near(p.display.width, 400); near(p.display.height, 800);
  near(p.visible.h, 1080); // full height is kept, width is cropped
  near(p.visible.w / p.visible.h, 400 / 800);
  near(p.visible.x + p.visible.w / 2, 960); // crop is centred
  near(p.videoRect.width / p.videoRect.height, 1920 / 1080); // never stretched
});

test('rendered video is never stretched in any mode or stage', () => {
  for (const fit of ['contain', 'cover']) {
    for (const stage of [{ w: 1366, h: 600 }, { w: 390, h: 700 }, { w: 900, h: 900 }, { w: 844, h: 360 }]) {
      const p = computePlacement({ w: 1280, h: 720 }, stage, fit);
      near(p.videoRect.width / p.videoRect.height, 1280 / 720, 1e-9);
    }
  }
});

test('automatic mode fills when little is lost and fits when a lot would be cropped', () => {
  assert.equal(resolveFit('auto', { w: 1920, h: 1080 }, { w: 1366, h: 700 }), 'cover'); // ~12% lost
  assert.equal(resolveFit('auto', { w: 1920, h: 1080 }, { w: 390, h: 760 }), 'contain'); // ~75% lost
  assert.equal(resolveFit('auto', { w: 1080, h: 1920 }, { w: 390, h: 800 }), 'cover'); // phone portrait
  assert.equal(resolveFit('fit', { w: 1920, h: 1080 }, { w: 1366, h: 700 }), 'contain');
  assert.equal(resolveFit('fill', { w: 1920, h: 1080 }, { w: 390, h: 760 }), 'cover');
  assert.ok(keptFractionWhenCovering({ w: 4, h: 3 }, { w: 4, h: 3 }) === 1);
});

test('invalid sizes never produce NaN geometry', () => {
  assert.equal(computePlacement({ w: 0, h: 0 }, { w: 400, h: 800 }, 'cover'), null);
  assert.equal(computePlacement({ w: 1280, h: 720 }, { w: 0, h: 800 }, 'cover'), null);
});

test('crop rect stays inside the video', () => {
  const p = computePlacement({ w: 1280, h: 720 }, { w: 300, h: 900 }, 'cover');
  const c = cropRect(p.visible, { w: 1280, h: 720 });
  assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= 1280 && c.y + c.h <= 720);
});

// ── overlay mapping ───────────────────────────────────────

test('a box maps to the same place whether mirrored coordinates are applied twice', () => {
  const p = computePlacement({ w: 1280, h: 720 }, { w: 1000, h: 500 }, 'cover');
  const box = { x: 0.2, y: 0.3, w: 0.3, h: 0.4 };
  const plain = overlayToStage(box, p, false);
  const flipped = overlayToStage(box, p, true);
  near(plain.y, flipped.y); near(plain.w, flipped.w);
  near(plain.x + plain.w / 2 + (flipped.x + flipped.w / 2), p.display.left * 2 + p.display.width); // mirror images about the centre
  assert.equal(overlayBoxStyle(box, true).left, `${(1 - 0.2 - 0.3) * 100}%`);
});

test('a plant at a known video pixel stays under the box in cover, contain and mirrored views', () => {
  const video = { w: 1280, h: 720 };
  const plantPx = { x: 640, y: 360 }; // exact centre of the video
  for (const fit of ['cover', 'contain']) {
    for (const mirrored of [false, true]) {
      const p = computePlacement(video, { w: 500, h: 900 }, fit);
      const nx = (plantPx.x - p.visible.x) / p.visible.w;
      const ny = (plantPx.y - p.visible.y) / p.visible.h;
      const st = overlayToStage({ x: nx, y: ny, w: 0, h: 0 }, p, mirrored);
      near(st.x, p.display.left + p.display.width / 2, 1e-6); // centre stays centre
      const back = stageToOverlay({ x: st.x, y: st.y }, p, mirrored);
      near(back.x, nx, 1e-9); near(back.y, ny, 1e-9);
      const px = overlayToVideo(back, p);
      near(px.x, plantPx.x, 1e-6); near(px.y, plantPx.y, 1e-6);
    }
  }
});

test('an off-centre plant keeps its video position through a resize', () => {
  const video = { w: 1920, h: 1080 };
  const plant = { x: 1400, y: 300 };
  for (const stage of [{ w: 1366, h: 680 }, { w: 1920, h: 900 }, { w: 700, h: 700 }]) {
    const p = computePlacement(video, stage, 'cover');
    if (plant.x < p.visible.x || plant.x > p.visible.x + p.visible.w) continue; // cropped out of view
    const o = { x: (plant.x - p.visible.x) / p.visible.w, y: (plant.y - p.visible.y) / p.visible.h };
    const st = overlayToStage({ ...o, w: 0, h: 0 }, p);
    // screen position must equal video position * scale + video rect origin
    near(st.x, plant.x * p.scale + p.videoRect.left, 1e-6);
    near(st.y, plant.y * p.scale + p.videoRect.top, 1e-6);
  }
});

test('analysis is reset only when the visible aspect really changes', () => {
  const a = computePlacement({ w: 1920, h: 1080 }, { w: 1000, h: 600 }, 'cover');
  const b = computePlacement({ w: 1920, h: 1080 }, { w: 1010, h: 600 }, 'cover');
  const c = computePlacement({ w: 1920, h: 1080 }, { w: 600, h: 1000 }, 'cover');
  assert.equal(visibleAspectChanged(visibleAspect(a), visibleAspect(b)), false);
  assert.equal(visibleAspectChanged(visibleAspect(a), visibleAspect(c)), true);
});

// ── profile guides ────────────────────────────────────────

const VIEWPORTS = { desktop: [1920, 1080], laptop: [1366, 700], portrait: [1080, 1920], tablet: [1024, 768], phoneLandscape: [844, 390] };

test('every profile gives a guide that is inside the view and within the size limits, in every viewport', () => {
  for (const id of PROFILE_ORDER) {
    for (const [name, [w, h]] of Object.entries(VIEWPORTS)) {
      const g = guideRect(id, w, h);
      assert.ok(g.x >= 0 && g.y >= 0 && g.x + g.w <= 1 + 1e-9 && g.y + g.h <= 1 + 1e-9, `${id}/${name} inside`);
      assert.ok(g.w >= 0.3 - 1e-9 && g.h >= 0.3 - 1e-9 && g.w <= 0.96 + 1e-9 && g.h <= 0.96 + 1e-9, `${id}/${name} limits ${JSON.stringify(g)}`);
      near(g.x + g.w / 2, 0.5); near(g.y + g.h / 2, 0.5); // centred
    }
  }
});

test('profiles produce visibly different guides', () => {
  const dims = (id, w = 1080, h = 1920) => { const g = guideRect(id, w, h); return { aspectPx: (g.w * w) / (g.h * h), area: g.w * g.h }; };
  assert.ok(dims('tall').aspectPx < dims('medium').aspectPx, 'tall is narrower than medium');
  assert.ok(dims('wide').aspectPx > dims('medium').aspectPx, 'wide is wider than medium');
  assert.ok(dims('small').area < dims('medium').area, 'small is more compact than medium');
  assert.ok(dims('large').area > dims('medium').area, 'large uses more of the view');
  const ids = new Set(PROFILE_ORDER.map((id) => JSON.stringify(guideRect(id, 1080, 1920, undefined))));
  assert.ok(ids.size >= 6, 'at least six distinct guide shapes in portrait');
  const land = new Set(PROFILE_ORDER.map((id) => JSON.stringify(guideRect(id, 1920, 1080, undefined))));
  assert.ok(land.size >= 6, 'at least six distinct guide shapes in landscape');
});

test('large plant uses most of the viewport in both orientations; trailing follows the long side', () => {
  for (const [w, h] of [[1920, 1080], [1080, 1920]]) {
    const g = guideRect('large', w, h);
    assert.ok(g.w >= 0.9 && g.h >= 0.9);
  }
  const tp = guideRect('trailing', 1080, 1920);
  const tl = guideRect('trailing', 1920, 1080);
  assert.ok(tp.h * 1920 > tp.w * 1080, 'trailing is tall in portrait');
  assert.ok(tl.w * 1920 > tl.h * 1080, 'trailing is wide in landscape');
});

test('profile validation parameters follow the profile, not just the guide', () => {
  const t = Object.fromEntries(PROFILE_ORDER.map((id) => [id, framingThresholds(id, 'identify')]));
  assert.notDeepEqual(t.small, t.large);
  assert.ok(t.large.minF < t.medium.minF);
  assert.ok(t.leaf.minF > t.medium.minF);
  assert.ok(t.wide.alignTolerance > t.medium.alignTolerance);
  assert.ok(t.small.alignTolerance < t.medium.alignTolerance);
  assert.equal(t.leaf.requireWholePlant, false);
  assert.equal(t.large.requireWholePlant, false);
  assert.equal(t.trailing.requireWholePlant, false);
  assert.equal(t.medium.requireWholePlant, true);
  // follow-up stays stricter than identify for the same profile
  assert.ok(framingThresholds('medium', 'followup').alignTolerance < t.medium.alignTolerance);
  for (const id of PROFILE_ORDER) assert.ok(SCAN_PROFILES[id].positioning.length > 10, `${id} has positioning text`);
});

test('the same plant is judged differently depending on the selected profile', () => {
  const W = 192, H = 256;
  const img = drawPlant(texturedBg(W, H, [170, 165, 155], 10), { cx: W / 2, cy: H / 2, rx: 30, ry: 40 });
  const run = (profileId) => { const a = createFrameAnalyzer(); let out; for (let i = 0; i < 10; i++) out = a.analyze({ image: img, frameW: 768, frameH: 1024, profileId, purposeId: 'identify' }); return out; };
  const small = run('small');
  const large = run('large');
  assert.notEqual(small.framing.F, large.framing.F, 'occupancy is measured against the profile guide');
  assert.deepEqual(small.frame, { w: 768, h: 1024 });
  assert.equal(large.profileId, 'large');
});

// ── camera ────────────────────────────────────────────────

test('constraint fallbacks never require a rear camera and end with "any camera"', () => {
  const a = buildAttempts({ facing: 'environment' });
  assert.ok(a.length >= 3);
  assert.deepEqual(a.at(-1), { video: true, audio: false });
  assert.ok(!JSON.stringify(a).includes('"exact"'));
  const withDev = buildAttempts({ facing: 'user', deviceId: 'abc' });
  assert.equal(withDev[0].video.deviceId.exact, 'abc');
  assert.deepEqual(withDev.at(-1), { video: true, audio: false });
});

test('a webcam-only laptop falls back until a camera opens', async () => {
  const seen = [];
  const media = {
    async getUserMedia(c) {
      seen.push(c);
      if (c.video?.facingMode) { const e = new Error('no rear'); e.name = 'OverconstrainedError'; throw e; }
      return { id: 'stream' };
    },
  };
  const s = await openCamera(media, { facing: 'environment' });
  assert.equal(s.id, 'stream');
  assert.equal(seen.length, 3);
});

test('permission denied and busy camera stop immediately (no pointless retries)', async () => {
  for (const name of ['NotAllowedError', 'NotReadableError']) {
    let calls = 0;
    const media = { async getUserMedia() { calls++; const e = new Error('x'); e.name = name; throw e; } };
    await assert.rejects(() => openCamera(media, {}), (e) => e.name === name);
    assert.equal(calls, 1);
  }
});

test('every failure kind gets its own message and the right recovery', () => {
  const cases = [
    [{ name: 'NotAllowedError' }, {}, 'permission_denied'],
    [{ name: 'NotFoundError' }, {}, 'no_camera'],
    [{ name: 'NotReadableError' }, {}, 'in_use'],
    [{ name: 'OverconstrainedError' }, {}, 'constraints'],
    [{ name: 'AbortError', message: 'boom' }, {}, 'init_failed'],
    [null, { hasMediaDevices: false, secure: false, host: 'http://192.168.1.4' }, 'insecure_context'],
    [null, { hasMediaDevices: false, secure: true }, 'unsupported_browser'],
  ];
  const titles = new Set();
  for (const [err, env, kind] of cases) {
    const r = classifyCameraError(err, env);
    assert.equal(r.kind, kind);
    assert.ok(CAMERA_ERROR_KINDS.includes(r.kind));
    assert.ok(r.help.length >= 1 && r.message.length > 20);
    titles.add(r.title);
  }
  assert.equal(titles.size, cases.length, 'no two failures share the same generic text');
  assert.equal(classifyCameraError(null, { hasMediaDevices: false, secure: false }).canRetry, false);
  assert.match(classifyCameraError(null, { hasMediaDevices: false, secure: false }).message, /localhost/);
});

test('mirroring only applies to front cameras', () => {
  assert.equal(isMirroredTrack({ getSettings: () => ({ facingMode: 'user' }) }), true);
  assert.equal(isMirroredTrack({ getSettings: () => ({ facingMode: 'environment' }) }), false);
  assert.equal(isMirroredTrack({ getSettings: () => ({}), label: 'Back Camera' }), false);
  assert.equal(isMirroredTrack({ getSettings: () => ({}), label: 'Front Camera' }), true);
});

// ── guide state ───────────────────────────────────────────

test('the guide state comes from real validation results', () => {
  const fb = (key, ready = false) => ({ feedback: { key, ready } });
  assert.equal(guideTone(null), 'neutral');
  assert.equal(guideTone(fb('no_subject')), 'neutral');
  assert.equal(guideTone(fb('too_small')), 'warning');
  assert.equal(guideTone(fb('off_center')), 'warning');
  assert.equal(guideTone(fb('dark')), 'error');
  assert.equal(guideTone(fb('blurry')), 'error');
  assert.equal(guideTone(fb('ready', true)), 'success');
});

test('a result computed for another layout is not drawn on this one', () => {
  const a = { frame: { w: 800, h: 600 }, profileId: 'medium' };
  assert.equal(analysisMatches(a, { frameW: 800, frameH: 600, profileId: 'medium' }), true);
  assert.equal(analysisMatches(a, { frameW: 600, frameH: 800, profileId: 'medium' }), false);
  assert.equal(analysisMatches(a, { frameW: 800, frameH: 600, profileId: 'tall' }), false);
  assert.equal(analysisMatches(null, { frameW: 1, frameH: 1, profileId: 'x' }), false);
});

// ── capture gating + unrelated objects ────────────────────

import { captureGate } from '../src/scan/scanUi.js';
import { solid } from './helpers/synth.js';

test('capture is allowed only when every live check passes', () => {
  assert.equal(captureGate({ live: false, feedback: null }).enabled, false);
  assert.equal(captureGate({ live: true, feedback: null }).enabled, false);
  assert.equal(captureGate({ live: true, feedback: { key: 'no_subject', ready: false, message: 'No plant detected.' } }).reason, 'No plant detected.');
  assert.equal(captureGate({ live: true, feedback: { key: 'too_small', ready: false, message: 'Move closer to the plant.' } }).enabled, false);
  assert.equal(captureGate({ live: true, feedback: { key: 'blurry', ready: false, message: 'Image is blurry.' } }).enabled, false);
  assert.equal(captureGate({ live: true, feedback: { key: 'ready', ready: true, message: 'Ready to capture.' } }).enabled, true);
  // an analysis already running blocks duplicate requests even when the view is ready
  assert.equal(captureGate({ live: true, busy: true, feedback: { key: 'ready', ready: true } }).enabled, false);
});

test('a non-plant object is never reported as ready, however well it is framed', () => {
  const W = 192, H = 256;
  const a = createFrameAnalyzer();
  // a bright red object, well centred and well sized: no vegetation colour
  const obj = drawPlant(texturedBg(W, H, [170, 165, 155], 10), { cx: W / 2, cy: H / 2, rx: 48, ry: 64, color: [200, 40, 40] });
  let out;
  for (let i = 0; i < 12; i++) out = a.analyze({ image: obj, frameW: W * 4, frameH: H * 4, profileId: 'medium', purposeId: 'identify' });
  assert.equal(out.feedback.ready, false);
  assert.equal(out.subject.found, false);
  assert.equal(captureGate({ live: true, feedback: out.feedback }).enabled, false);
  // and an empty scene
  const b = createFrameAnalyzer();
  for (let i = 0; i < 8; i++) out = b.analyze({ image: solid(W, H, [120, 120, 120]), frameW: W * 4, frameH: H * 4, profileId: 'medium', purposeId: 'identify' });
  assert.equal(out.feedback.key, 'no_subject');
});
