// Distance / framing guidance: decision table, directional consistency, coordinate invariance,
// target selection against green backgrounds, tracking and stale results.
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFraming, validBox, pickFeedbackKey } from '../src/algorithms/framing.js';
import { framingThresholds, guideRect } from '../src/algorithms/scanProfiles.js';
import { locatePlant } from '../src/algorithms/plantLocalizer.js';
import { assessImageQuality } from '../src/algorithms/imageQuality.js';
import { createFrameAnalyzer } from '../src/scan/frameAnalyzer.js';
import { isStaleResult } from '../src/scan/scanUi.js';
import { texturedBg, drawPlant, gardenBg, blur } from './helpers/synth.js';

const FW = 1080;
const FH = 1920;

/** A subject box whose framing occupancy F (%) is exactly `F`, centred (plus offset) in the guide. */
function subjectAt(F, { profileId = 'medium', dx = 0, dy = 0, reliability = 0.8, touches = {} } = {}) {
  const g = guideRect(profileId, FW, FH);
  const w = (g.w * F) / 100;
  const h = (g.h * F) / 100;
  const cx = g.x + g.w / 2 + dx;
  const cy = g.y + g.h / 2 + dy;
  return {
    found: true,
    bbox: { x: cx - w / 2, y: cy - h / 2, w, h },
    reliability,
    touches: { left: false, right: false, top: false, bottom: false, ...touches },
    competingSubjects: 0,
  };
}
const frame = (subject, profileId = 'medium') => evaluateFraming({ subject, frameW: FW, frameH: FH, profileId, purposeId: 'identify' });

test('decision table: unreliable / missing subject gives no distance instruction at all', () => {
  assert.equal(frame(null).state, 'no_subject');
  assert.equal(frame({ found: false, bbox: null }).state, 'no_subject');
  assert.equal(frame(subjectAt(70, { reliability: 0.1 })).state, 'unreliable');
  const bg = frame({ found: false, bbox: null, reason: 'background' });
  assert.equal(bg.state, 'no_subject');
  assert.equal(bg.rule, 'background-not-a-plant');
  assert.equal(bg.F, null);
});

test('decision table: 15%, 30%, 45% -> too small ("Move closer")', () => {
  for (const F of [15, 30, 45]) {
    const r = frame(subjectAt(F));
    assert.equal(r.state, 'too_small', `F=${F}`);
    assert.ok(Math.abs(r.F - F) < 0.5, `measured ${r.F}`);
  }
});

test('decision table: 70% centred -> ok; off-centre -> centre it', () => {
  assert.equal(frame(subjectAt(70)).state, 'ok');
  const off = frame(subjectAt(70, { dx: 0.2 }));
  assert.equal(off.state, 'off_center');
  assert.equal(off.rule, 'offset>tolerance');
});

test('decision table: 120% -> too large; cut-off plant at an in-range size -> cropped', () => {
  // the small-plant guide is narrow enough that a 120% subject still fits inside the frame
  assert.equal(frame(subjectAt(120, { profileId: 'small' }), 'small').state, 'too_large');
  // a box wider than the frame itself is not a valid detection
  assert.equal(frame(subjectAt(130)).state, 'no_subject');
  assert.equal(frame(subjectAt(80, { touches: { right: true } })).state, 'cropped');
});

test('leaf close-up does not demand a whole plant (permitted clipping)', () => {
  const r = frame(subjectAt(75, { profileId: 'leaf', touches: { right: true } }), 'leaf');
  assert.equal(r.state, 'ok');
});

test('invalid bounding boxes are rejected, never measured', () => {
  const bad = [
    { x: 0.1, y: 0.1, w: 0, h: 0.4 },
    { x: NaN, y: 0, w: 0.4, h: 0.4 },
    { x: 0.5, y: 0.5, w: 0.9, h: 0.9 },
    { x: 0, y: 0, w: -0.2, h: 0.3 },
  ];
  for (const bbox of bad) {
    assert.equal(validBox(bbox), false);
    const r = frame({ found: true, bbox, reliability: 0.9 });
    assert.equal(r.state, 'no_subject');
    assert.equal(r.F, null);
    assert.equal(r.rule, 'invalid-bbox');
  }
  assert.equal(evaluateFraming({ subject: subjectAt(70), frameW: 0, frameH: FH }).state, 'no_subject');
});

test('directional consistency: a bigger plant never lowers F; a smaller one never raises it', () => {
  let prev = -Infinity;
  for (let F = 5; F <= 110; F += 5) { // up to the largest size that still fits inside the frame
    const r = frame(subjectAt(F));
    assert.ok(r.F > prev, `F should increase with size (${prev} -> ${r.F})`);
    prev = r.F;
  }
  // a small distant subject is never classified as too large
  for (const F of [5, 10, 20, 30, 40]) assert.notEqual(frame(subjectAt(F)).state, 'too_large');
});

test('width/height occupancy: F is the larger of the two and uses one coordinate system', () => {
  const g = guideRect('medium', FW, FH);
  const s = { found: true, bbox: { x: 0.2, y: 0.3, w: g.w * 0.5, h: g.h * 0.8 }, reliability: 0.8, touches: {} };
  const r = frame(s);
  assert.ok(Math.abs(r.widthOccupancy - 50) < 0.5);
  assert.ok(Math.abs(r.heightOccupancy - 80) < 0.5);
  assert.equal(r.F, Math.max(r.widthOccupancy, r.heightOccupancy));
});

test('coordinate invariance: the same normalised geometry gives the same decision at any resolution', () => {
  const s = subjectAt(40);
  const sizes = [[270, 480], [540, 960], [1080, 1920], [2160, 3840]];
  const rs = sizes.map(([w, h]) => evaluateFraming({ subject: s, frameW: w, frameH: h, profileId: 'medium', purposeId: 'identify' }));
  for (const r of rs) {
    assert.equal(r.state, rs[0].state);
    assert.ok(Math.abs(r.F - rs[0].F) < 0.01);
  }
});

test('profile thresholds are respected: tall allows more, trailing and large start lower', () => {
  const stateFor = (F, profileId) => frame(subjectAt(F, { profileId }), profileId).state;
  assert.equal(stateFor(87, 'tall'), 'ok');
  assert.equal(stateFor(87, 'medium'), 'too_large');
  assert.equal(stateFor(52, 'trailing'), 'ok');
  assert.equal(stateFor(52, 'medium'), 'too_small');
  assert.equal(stateFor(45, 'large'), 'ok');
  assert.ok(framingThresholds('leaf', 'identify').minF >= framingThresholds('medium', 'identify').minF);
});

test('feedback priority: a framing instruction is never hidden behind a lighting one', () => {
  assert.equal(pickFeedbackKey({ framing: { state: 'too_small' }, lighting: 'bright' }), 'too_small');
  assert.equal(pickFeedbackKey({ framing: { state: 'ok' }, blurry: true }), 'blurry');
});

// ── detection against real-looking backgrounds ─────────────────────────────────
const W = 192;
const H = 256;
const garden = (frac, color) => {
  const ry = (H * frac) / 2;
  return drawPlant(gardenBg(W, H, 3), { cx: W / 2, cy: H * 0.68, rx: ry * 0.75, ry, seed: 5, color });
};
const plain = (frac) => drawPlant(texturedBg(W, H, [196, 186, 170], 8, 3), { cx: W / 2, cy: H / 2, rx: (H * frac * 0.75) / 2, ry: (H * frac) / 2, seed: 5 });
const run = (a, img, n, profileId = 'medium') => {
  let out;
  for (let i = 0; i < n; i++) out = a.analyze({ image: img, frameW: W * 4, frameH: H * 4, profileId, purposeId: 'identify' });
  return out;
};

test('REGRESSION (7 m report): a small plant inside green grass/trees is never "too large"', () => {
  for (const frac of [0.12, 0.2, 0.3]) {
    const out = run(createFrameAnalyzer(), garden(frac, [25, 160, 40]), 8);
    assert.notEqual(out.feedback.key, 'too_large', `plant ${frac * 100}% of frame`);
    assert.notEqual(out.feedback.message, 'Move farther away.');
    assert.equal(out.feedback.ready, false);
  }
});

test('garden: when the plant can be isolated, occupancy tracks real size and says "move closer"', () => {
  const Fs = [];
  for (const frac of [0.4, 0.3, 0.2, 0.12]) {
    const out = run(createFrameAnalyzer(), garden(frac, [25, 160, 40]), 8);
    assert.equal(out.feedback.key, 'too_small', `plant ${frac * 100}%`);
    Fs.push(out.framing.F);
  }
  for (let i = 1; i < Fs.length; i++) assert.ok(Fs[i] < Fs[i - 1], `F must fall as the plant shrinks: ${Fs}`);
});

test('garden: plant the same colour as the background -> undetermined, not a fabricated distance', () => {
  const out = run(createFrameAnalyzer(), garden(0.3, [50, 130, 45]), 8);
  assert.equal(out.subject.found, false);
  assert.equal(out.feedback.key, 'no_subject');
  assert.equal(out.framing.F, null);
  assert.match(out.feedback.message, /No clear plant detected/);
});

test('entire background selected as the plant is rejected as background', () => {
  const lawn = texturedBg(W, H, [60, 140, 50], 12, 4); // a frame full of grass, no distinct plant
  const r = locatePlant(lawn, { maxDim: 128 });
  assert.equal(r.found, false);
  assert.equal(r.reason, 'background');
});

test('plain-background plant still measures correctly (no regression)', () => {
  assert.equal(run(createFrameAnalyzer(), plain(0.3), 8).feedback.key, 'too_small');
  assert.equal(run(createFrameAnalyzer(), plain(0.5), 8).feedback.key, 'ready');
});

// ── image detail, readiness, tracking, staleness ───────────────────────────────
test('blurry plant region -> not ready', () => {
  const sharp = drawPlant(texturedBg(W, H, [196, 186, 170], 8, 3), { cx: W / 2, cy: H / 2, rx: 50, ry: 66, seed: 5 });
  assert.equal(run(createFrameAnalyzer(), sharp, 10).feedback.key, 'ready');
  const out = run(createFrameAnalyzer(), blur(sharp, 4, 3), 10);
  assert.equal(out.feedback.ready, false);
});

test('previous valid detection disappears -> readiness and track reset within two frames', () => {
  const a = createFrameAnalyzer();
  const good = drawPlant(texturedBg(W, H, [196, 186, 170], 8, 3), { cx: W / 2, cy: H / 2, rx: 50, ry: 66, seed: 5 });
  assert.equal(run(a, good, 10).feedback.ready, true);
  const empty = texturedBg(W, H, [196, 186, 170], 8, 3);
  run(a, empty, 1);
  const afterTwo = run(a, empty, 1);
  assert.equal(afterTwo.feedback.ready, false);
  assert.equal(afterTwo.feedback.key, 'no_subject');
  assert.equal(afterTwo.diag.tracked, false);
  assert.equal(afterTwo.diag.bbox, null);
});

test('tracking smooths box jitter without hiding real movement', () => {
  const a = createFrameAnalyzer();
  const mk = (rx) => drawPlant(texturedBg(W, H, [196, 186, 170], 8, 3), { cx: W / 2, cy: H / 2, rx, ry: rx * 1.3, seed: 5 });
  run(a, mk(40), 6);
  const jump = run(a, mk(70), 1);
  const settled = run(a, mk(70), 6);
  assert.ok(jump.diag.bbox.w < settled.diag.bbox.w + 1e-9, 'smoothed box lags one frame');
  assert.ok(settled.diag.bbox.w > 0.5, 'but converges to the new size');
});

test('stale asynchronous results are ignored', () => {
  assert.equal(isStaleResult({ resultEpoch: 3, currentEpoch: 4 }), true); // different session/profile/aspect
  assert.equal(isStaleResult({ resultEpoch: 4, currentEpoch: 4 }), false);
  assert.equal(isStaleResult({ resultEpoch: 4, currentEpoch: 4, receivedAt: 1000, now: 4500, maxAgeMs: 2000 }), true); // too old
  assert.equal(isStaleResult({ resultEpoch: 4, currentEpoch: 4, receivedAt: 4000, now: 4500, maxAgeMs: 2000 }), false);
});

test('detail: a plant that fits the guide but spans too few real pixels cannot pass assessment', () => {
  const img = drawPlant(texturedBg(W, H, [196, 186, 170], 8, 3), { cx: W / 2, cy: H / 2, rx: 50, ry: 66, seed: 5 });
  const subject = locatePlant(img, { maxDim: 128 });
  const framing = evaluateFraming({ subject, frameW: 150, frameH: 200, profileId: 'medium' });
  const q = assessImageQuality({ image: img, originalSize: { width: 150, height: 200 }, mode: 'capture', subject, framing });
  assert.ok(q.parameters.resolution.subjectDetailPx > 0, 'detail is measured on the plant region, not the frame');
  assert.notEqual(q.parameters.resolution.status, 'passed');
});

test('uploads: still-image wording, never live camera commands', () => {
  const img = drawPlant(texturedBg(W, H, [196, 186, 170], 8, 3), { cx: W / 2, cy: H / 2, rx: 14, ry: 18, seed: 5 });
  const subject = locatePlant(img, { maxDim: 128 });
  const framing = evaluateFraming({ subject, frameW: 1920, frameH: 2560, profileId: 'medium' });
  const q = assessImageQuality({ image: img, originalSize: { width: 1920, height: 2560 }, mode: 'upload', subject, framing });
  const text = [...q.instructions, ...q.failures.map((f) => f.reason), ...q.warnings.map((w) => w.reason)].join(' | ');
  assert.match(text, /Upload a closer photo/);
  assert.doesNotMatch(text, /Move closer|Move farther|Hold your camera/i);
});

test('uploads: a plant that colour cannot separate from greenery is warned, not blocked', () => {
  const img = garden(0.3, [50, 130, 45]);
  const subject = locatePlant(img, { maxDim: 128 });
  assert.equal(subject.reason, 'background');
  const framing = evaluateFraming({ subject, frameW: 1920, frameH: 2560, profileId: 'medium' });
  const up = assessImageQuality({ image: img, originalSize: { width: 1920, height: 2560 }, mode: 'upload', subject, framing });
  assert.equal(up.parameters.subjectVisibility.status, 'warning');
  assert.equal(up.parameters.framing.status, 'unable'); // no distance claim was made
  const live = assessImageQuality({ image: img, originalSize: { width: 1920, height: 2560 }, mode: 'capture', subject, framing });
  assert.equal(live.parameters.subjectVisibility.status, 'failed'); // the live gate stays strict
});
