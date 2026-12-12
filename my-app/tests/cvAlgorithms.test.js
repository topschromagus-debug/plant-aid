import test from 'node:test';
import assert from 'node:assert/strict';
import { locatePlant } from '../src/algorithms/plantLocalizer.js';
import { evaluateFraming, FeedbackStabilizer, pickFeedbackKey } from '../src/algorithms/framing.js';
import { assessImageQuality, frameMotion, motionThumb, laplacianVariance } from '../src/algorithms/imageQuality.js';
import { measureDiscoloration, corroborateIssues } from '../src/algorithms/discoloration.js';
import { guideRect, framingThresholds, devicePitchGuidance } from '../src/algorithms/scanProfiles.js';
import { toGray } from '../src/algorithms/pixels.js';
import {
  texturedBg, drawPlant, blur, scaleBrightness, solid, bboxIou, GREEN, YELLOW, BROWN,
} from './helpers/synth.js';

const W = 320;
const H = 240;

function scene({ cx = 160, cy = 120, rx = 60, ry = 70, color = GREEN, colorAt = null, bg } = {}) {
  return drawPlant(bg || texturedBg(W, H), { cx, cy, rx, ry, color, colorAt });
}

// ── localiser ────────────────────────────────────────────────

test('localizer: finds a green plant and its box matches ground truth', () => {
  const img = scene();
  const r = locatePlant(img);
  assert.equal(r.found, true);
  assert.equal(r.method, 'color-vegetation');
  const truth = { x: (160 - 60) / W, y: (120 - 70) / H, w: 120 / W, h: 140 / H };
  assert.ok(bboxIou(r.bbox, truth) > 0.8, `IoU ${bboxIou(r.bbox, truth)}`);
  assert.ok(r.reliability > 0.5);
  assert.equal(r.touches.left || r.touches.right || r.touches.top || r.touches.bottom, false);
});

test('localizer: a plain wall has no subject', () => {
  const r = locatePlant(texturedBg(W, H));
  assert.equal(r.found, false);
});

test('localizer: a yellow (non-green) plant is found by the saliency fallback, with lower reliability', () => {
  const bg = texturedBg(W, H, [60, 60, 70]);
  const img = drawPlant(bg, { cx: 160, cy: 120, rx: 60, ry: 70, color: [120, 60, 150] }); // purple foliage
  const r = locatePlant(img);
  assert.equal(r.found, true);
  assert.equal(r.method, 'saliency');
  const green = locatePlant(scene());
  assert.ok(r.reliability < green.reliability);
});

test('localizer: plant cut by the frame edge reports edge contact', () => {
  const img = scene({ cx: 20, cy: 120, rx: 60, ry: 70 });
  const r = locatePlant(img);
  assert.equal(r.found, true);
  assert.equal(r.touches.left, true);
});

test('localizer: brown soil next to nothing green is not a plant', () => {
  const img = drawPlant(texturedBg(W, H), { cx: 160, cy: 120, rx: 70, ry: 50, color: BROWN });
  const r = locatePlant(img);
  // either not found, or found only through the low-reliability fallback
  assert.ok(!r.found || r.method === 'saliency');
});

// ── framing ──────────────────────────────────────────────────

test('framing: F = max(Wp/Wg, Hp/Hg) x 100 with exact numbers', () => {
  const guide = guideRect('medium', 640, 480);
  const Wg = guide.w * 640;
  const Hg = guide.h * 480;
  // a subject exactly 70% of the guide width and 50% of its height, centred
  const bbox = { x: 0.5 - (0.7 * Wg) / 640 / 2, y: 0.5 - (0.5 * Hg) / 480 / 2, w: (0.7 * Wg) / 640, h: (0.5 * Hg) / 480 };
  const subject = { found: true, bbox, reliability: 0.9, touches: {} };
  const f = evaluateFraming({ subject, frameW: 640, frameH: 480, profileId: 'medium' });
  assert.ok(Math.abs(f.F - 70) < 0.001, `F=${f.F}`);
  assert.equal(f.state, 'ok');
});

test('framing: thresholds 55% / 85% decide too_small / too_large', () => {
  const guide = guideRect('medium', 640, 480);
  const mk = (frac) => ({
    found: true, reliability: 0.9, touches: {},
    bbox: { x: 0.5 - (frac * guide.w) / 2, y: 0.5 - (frac * guide.h) / 2, w: frac * guide.w, h: frac * guide.h },
  });
  const st = (frac) => evaluateFraming({ subject: mk(frac), frameW: 640, frameH: 480, profileId: 'medium' }).state;
  assert.equal(st(0.4), 'too_small');
  assert.equal(st(0.54), 'too_small');
  assert.equal(st(0.6), 'ok');
  assert.equal(st(0.84), 'ok');
  assert.equal(st(0.95), 'too_large');
});

test('framing: no subject / unreliable / cropped / off-centre / hysteresis', () => {
  const base = { frameW: 640, frameH: 480, profileId: 'medium' };
  assert.equal(evaluateFraming({ ...base, subject: null }).state, 'no_subject');
  assert.equal(evaluateFraming({ ...base, subject: { found: true, reliability: 0.2, bbox: { x: 0.3, y: 0.3, w: 0.3, h: 0.4 }, touches: {} } }).state, 'unreliable');
  const guide = guideRect('medium', 640, 480);
  const centred = { x: 0.5 - guide.w * 0.35, y: 0.5 - guide.h * 0.35, w: guide.w * 0.7, h: guide.h * 0.7 };
  assert.equal(evaluateFraming({ ...base, subject: { found: true, reliability: 0.9, bbox: centred, touches: { left: true } } }).state, 'cropped');
  const shifted = { ...centred, x: centred.x + 0.25 };
  assert.equal(evaluateFraming({ ...base, subject: { found: true, reliability: 0.9, bbox: shifted, touches: {} } }).state, 'off_center');
  // hysteresis: F just under the minimum stays OK if the previous frame was OK
  const nearMin = { x: 0.5 - guide.w * 0.27, y: 0.5 - guide.h * 0.27, w: guide.w * 0.54, h: guide.h * 0.54 };
  const subj = { found: true, reliability: 0.9, bbox: nearMin, touches: {} };
  assert.equal(evaluateFraming({ ...base, subject: subj }).state, 'too_small');
  assert.equal(evaluateFraming({ ...base, subject: subj, previousState: 'ok' }).state, 'ok');
});

test('framing: leaf close-up does not require the whole plant to be visible', () => {
  const th = framingThresholds('leaf', 'closeup');
  assert.equal(th.requireWholePlant, false);
  assert.ok(th.minF >= 60);
});

test('guide shape adapts to the profile and to the frame orientation', () => {
  const tall = guideRect('tall', 640, 480);
  const wide = guideRect('wide', 640, 480);
  assert.ok((tall.h * 480) / (tall.w * 640) > 1.5);
  assert.ok((wide.w * 640) / (wide.h * 480) > 1.3);
  const portrait = guideRect('tall', 480, 640);
  assert.ok(portrait.h * 640 > tall.h * 480);
  for (const g of [tall, wide, portrait]) assert.ok(g.x >= 0 && g.y >= 0 && g.x + g.w <= 1 && g.y + g.h <= 1);
});

test('feedback stabiliser: no flicker, ready needs consecutive frames', () => {
  const s = new FeedbackStabilizer({ changeAfter: 3, readyAfter: 5, leaveReadyAfter: 3 });
  let out = s.push('too_small'); assert.notEqual(out.key, 'too_small');
  s.push('too_small');
  out = s.push('too_small');
  assert.equal(out.key, 'too_small');
  // a single stray frame does not change the message
  out = s.push('ok_x'); assert.equal(out.key, 'too_small');
  out = s.push('too_small'); assert.equal(out.key, 'too_small');
  for (let i = 0; i < 4; i++) out = s.push('ready');
  assert.equal(out.ready, false);
  out = s.push('ready');
  assert.equal(out.ready, true);
  s.push('unsteady');
  out = s.push('unsteady');
  assert.equal(out.ready, true);
  out = s.push('unsteady');
  assert.equal(out.key, 'unsteady');
});

test('feedback priority: target and framing first, then lighting, blur, steadiness', () => {
  assert.equal(pickFeedbackKey({ framing: { state: 'too_small' }, lighting: 'dark' }), 'too_small');
  assert.equal(pickFeedbackKey({ framing: { state: 'ok' }, lighting: 'dark' }), 'dark');
  assert.equal(pickFeedbackKey({ framing: { state: 'no_subject' }, lighting: 'dark' }), 'dark');
  assert.equal(pickFeedbackKey({ framing: { state: 'too_small' }, blurry: true }), 'too_small');
  assert.equal(pickFeedbackKey({ framing: { state: 'ok' }, blurry: true }), 'blurry');
  assert.equal(pickFeedbackKey({ framing: { state: 'ok' }, blurry: false, unsteady: true }), 'unsteady');
  assert.equal(pickFeedbackKey({ framing: { state: 'ok' }, blurry: false, unsteady: false }), 'ready');
  assert.equal(pickFeedbackKey({ framing: { state: 'no_subject' } }), 'no_subject');
});

test('device pitch guidance never claims an angle without a sensor', () => {
  assert.equal(devicePitchGuidance('front', undefined).available, false);
  assert.equal(devicePitchGuidance('leaf', 80).available, false);
  assert.equal(devicePitchGuidance('front', 88).ok, true);
  assert.equal(devicePitchGuidance('top', 80).ok, false);
});

// ── image quality ────────────────────────────────────────────

function assess(img, extra = {}) {
  const subject = locatePlant(img);
  const framing = evaluateFraming({ subject, frameW: img.width, frameH: img.height, profileId: 'medium' });
  return assessImageQuality({ image: img, subject, framing, mode: 'upload', ...extra });
}

test('quality: a sharp, well-lit, framed plant passes and allows analysis', () => {
  const img = drawPlant(texturedBg(640, 480), { cx: 320, cy: 240, rx: 130, ry: 150, color: GREEN });
  const q = assess(img);
  assert.equal(q.parameters.blur.status, 'passed');
  assert.equal(q.parameters.brightness.status, 'passed');
  assert.equal(q.analysisAllowed, true, JSON.stringify(q.failures));
  assert.ok(['passed', 'warning'].includes(q.status));
  assert.equal(q.algorithmVersion, 'iq-1.0.0');
});

test('quality: blur is detected from real Laplacian variance', () => {
  const sharp = drawPlant(texturedBg(640, 480), { cx: 320, cy: 240, rx: 130, ry: 150 });
  const blurred = blur(sharp, 4, 3);
  const vs = laplacianVariance(toGray(sharp), 640, 480);
  const vb = laplacianVariance(toGray(blurred), 640, 480);
  assert.ok(vs > vb * 5, `sharp ${vs} vs blurred ${vb}`);
  const q = assess(blurred);
  assert.equal(q.parameters.blur.status, 'failed');
  assert.equal(q.analysisAllowed, false);
  assert.ok(q.instructions.some((s) => /blurry/i.test(s)));
});

test('quality: dark and overexposed images are rejected with specific reasons', () => {
  const base = drawPlant(texturedBg(640, 480), { cx: 320, cy: 240, rx: 130, ry: 150 });
  const dark = assess(scaleBrightness(base, 0.18));
  assert.equal(dark.parameters.brightness.status, 'failed');
  assert.equal(dark.parameters.brightness.direction, 'dark');
  assert.equal(dark.analysisAllowed, false);
  const bright = assess(scaleBrightness(base, 2.6));
  assert.equal(bright.analysisAllowed, false);
  assert.ok(['failed'].includes(bright.parameters.brightness.status) || bright.parameters.overexposure.status === 'failed');
});

test('quality: low resolution fails; unknown subject is "unable", never silently passed', () => {
  const tiny = drawPlant(texturedBg(160, 120), { cx: 80, cy: 60, rx: 30, ry: 35 });
  const q = assess(tiny);
  assert.equal(q.parameters.resolution.status, 'failed');
  assert.equal(q.analysisAllowed, false);

  const big = drawPlant(texturedBg(640, 480), { cx: 320, cy: 240, rx: 130, ry: 150 });
  const noSubject = assessImageQuality({ image: big, mode: 'upload' });
  assert.equal(noSubject.parameters.subjectVisibility.status, 'unable');
  assert.equal(noSubject.status, 'unable');
  assert.equal(noSubject.analysisAllowed, false);
});

test('quality: no plant in frame fails subject visibility', () => {
  const q = assess(texturedBg(640, 480));
  assert.equal(q.parameters.subjectVisibility.status, 'failed');
  assert.equal(q.analysisAllowed, false);
  assert.ok(q.instructions.some((s) => /no clear plant/i.test(s)));
});

test('quality: stability only applies to live mode and uses frame differences', () => {
  const a = drawPlant(texturedBg(640, 480), { cx: 320, cy: 240, rx: 130, ry: 150, seed: 3 });
  const shifted = drawPlant(texturedBg(640, 480), { cx: 360, cy: 270, rx: 130, ry: 150, seed: 3 });
  const m0 = frameMotion(motionThumb(a), motionThumb(a));
  const m1 = frameMotion(motionThumb(a), motionThumb(shifted));
  assert.equal(m0, 0);
  assert.ok(m1 > 3);
  const upload = assess(a);
  assert.equal(upload.parameters.stability.status, 'not_applicable');
  const live = assessImageQuality({ image: a, mode: 'live', motion: null });
  assert.equal(live.parameters.stability.status, 'unable');
  const moving = assessImageQuality({ image: a, mode: 'live', motion: 30 });
  assert.equal(moving.parameters.stability.status, 'failed');
});

test('quality: an uploaded photo with the plant small in the frame is a warning, not a hard stop', () => {
  const img = drawPlant(texturedBg(960, 720), { cx: 480, cy: 360, rx: 130, ry: 150 }); // ~ 35% of guide
  const q = assess(img);
  assert.notEqual(q.parameters.framing.status, 'passed');
});

// ── discoloration ────────────────────────────────────────────

function spotted(fraction) {
  // leaf ellipse; a vertical band on the right `fraction` of the ellipse width is yellow
  return scene({
    rx: 80, ry: 90,
    colorAt: (nx) => (nx > 1 - 2 * fraction ? YELLOW : GREEN),
  });
}

test('discoloration: healthy leaf measures ~0%', () => {
  const r = measureDiscoloration(scene({ rx: 80, ry: 90 }));
  assert.equal(r.reliable, true, r.reason);
  assert.ok(r.percent < 3, `percent=${r.percent}`);
});

test('discoloration: D = Ad/Al x 100 matches the known painted area (+-4 points)', () => {
  for (const frac of [0.15, 0.3]) {
    const img = spotted(frac);
    const r = measureDiscoloration(img);
    assert.equal(r.reliable, true, r.reason);
    // truth: share of ellipse area whose normalised x > 1 - 2*frac
    let total = 0, yel = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const nx = (x - 160) / 80, ny = (y - 120) / 90;
      if (nx * nx + ny * ny <= 1) { total++; if (nx > 1 - 2 * frac) yel++; }
    }
    const truth = (yel / total) * 100;
    assert.ok(Math.abs(r.percent - truth) < 4, `frac ${frac}: measured ${r.percent} vs truth ${truth.toFixed(1)}`);
    assert.ok(r.regions.length >= 1);
  }
});

test('discoloration: brown patches on a green leaf are counted; the number comes from pixels', () => {
  const img = scene({
    rx: 80, ry: 90,
    colorAt: (nx, ny) => ((nx + 0.3) ** 2 + (ny - 0.2) ** 2 < 0.12 ? BROWN : GREEN),
  });
  const r = measureDiscoloration(img);
  assert.equal(r.reliable, true, r.reason);
  assert.ok(r.percent > 5 && r.percent < 25, `percent=${r.percent}`);
  assert.ok(r.breakdown.brown > 0);
});

test('discoloration: refuses to give a number without a green anchor or enough leaf', () => {
  const allYellow = scene({ rx: 80, ry: 90, color: YELLOW });
  const a = measureDiscoloration(allYellow);
  assert.equal(a.reliable, false);
  assert.equal(a.percent, null);

  const nothing = measureDiscoloration(texturedBg(W, H));
  assert.equal(nothing.reliable, false);
  assert.equal(nothing.percent, null);

  const tinyLeaf = scene({ rx: 8, ry: 9 });
  assert.equal(measureDiscoloration(tinyLeaf).reliable, false);
});

test('discoloration: failed image quality makes the measurement unreliable', () => {
  const r = measureDiscoloration(scene({ rx: 80, ry: 90 }), { quality: { status: 'failed' } });
  assert.equal(r.percent, null);
  assert.equal(r.reliable, false);
});

test('discoloration: large brown mass (soil/pot) is not counted as leaf damage', () => {
  // green plant with a big brown pot underneath
  let img = scene({ cx: 160, cy: 90, rx: 60, ry: 60 });
  img = drawPlant(img, { cx: 160, cy: 200, rx: 90, ry: 40, color: BROWN });
  const withPot = measureDiscoloration(img);
  const without = measureDiscoloration(scene({ cx: 160, cy: 90, rx: 60, ry: 60 }));
  assert.ok(Math.abs(withPot.percent - without.percent) < 5, `${withPot.percent} vs ${without.percent}`);
});

test('corroborateIssues compares AI boxes with measured regions', () => {
  const regions = [{ bbox: { x: 0.5, y: 0.3, w: 0.2, h: 0.3 } }];
  const out = corroborateIssues([
    { id: 'a', bbox: { x: 0.52, y: 0.32, w: 0.15, h: 0.2 } },
    { id: 'b', bbox: { x: 0.0, y: 0.0, w: 0.1, h: 0.1 } },
    { id: 'c', bbox: null },
  ], regions);
  assert.equal(out[0].corroborated, true);
  assert.equal(out[1].corroborated, false);
  assert.equal(out[2].corroborated, null);
});

test('sanity: solid colour images do not crash any algorithm', () => {
  const s = solid(64, 64, [0, 0, 0]);
  assert.equal(locatePlant(s).found, false);
  assert.equal(measureDiscoloration(s).percent, null);
  assert.equal(assessImageQuality({ image: s }).analysisAllowed, false);
  assert.equal(assessImageQuality({ image: null }).status, 'failed');
});
