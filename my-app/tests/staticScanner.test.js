// The simplified scanner: static guides, predefined parameters, capture never gated by live
// detection, and lenient-but-real post-capture validation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canCapture } from '../src/scan/scanUi.js';
import { SCAN_PROFILES, PROFILE_ORDER, guideRect, recommendedDistanceLabel } from '../src/algorithms/scanProfiles.js';
import { assessImageQuality, STATUS } from '../src/algorithms/imageQuality.js';
import { locatePlant } from '../src/algorithms/plantLocalizer.js';
import { evaluateFraming } from '../src/algorithms/framing.js';
import { texturedBg, drawPlant, blur } from './helpers/synth.js';

const W = 640;
const H = 480;
const assess = (img, mode = 'capture', size = { width: 1600, height: 1200 }) => {
  const subject = locatePlant(img, { maxDim: 128 });
  const framing = evaluateFraming({ subject, frameW: size.width, frameH: size.height, profileId: 'medium' });
  return assessImageQuality({ image: img, originalSize: size, mode, subject, framing });
};
const scale = (img, k) => ({ ...img, data: img.data.map((v, i) => (i % 4 === 3 ? v : Math.min(255, v * k))) });
const plant = (over = {}) => drawPlant(texturedBg(W, H, [196, 186, 170], 8, 3), { cx: 320, cy: 240, rx: 130, ry: 150, seed: 5, ...over });

// ── capture rules (spec table) ─────────────────────────────────────────────
test('capture button: disabled only while the camera starts, while capturing/analysing, or when a set is full', () => {
  assert.equal(canCapture({ frameReady: false }), false); // camera initialising
  assert.equal(canCapture({ frameReady: true }), true); // camera ready: no plant detection required
  assert.equal(canCapture({ frameReady: true, busy: true }), false); // analysis running: no duplicate submissions
  assert.equal(canCapture({ frameReady: true, batchFull: true }), false);
  assert.equal(canCapture({}), false);
});

test('the live scanner has no detection, tracking, worker, distance or per-frame processing', () => {
  const src = readFileSync(new URL('../src/scan/LiveScanner.jsx', import.meta.url), 'utf8');
  for (const banned of ['Worker', 'locatePlant', 'frameAnalyzer', 'evaluateFraming', 'plantLocalizer', 'identifyPlant', 'fetch(', 'setInterval', 'getImageData', 'plant-box']) {
    assert.ok(!src.includes(banned), `LiveScanner must not contain ${banned}`);
  }
  assert.ok(!/Move (closer|farther)/i.test(src), 'no live distance instructions');
});

// ── predefined profiles ────────────────────────────────────────────────────
test('every profile is fully configured in ONE place, with a recommended (not measured) distance', () => {
  const expected = { small: '20-40 cm', medium: '30-60 cm', tall: '50-100 cm', wide: '50-100 cm', trailing: '30-80 cm', large: '80-200 cm', leaf: '10-25 cm' };
  for (const id of PROFILE_ORDER) {
    const p = SCAN_PROFILES[id];
    assert.ok(p.distance && p.checklist?.length >= 3 && p.lighting && p.visibleParts && p.positioning, `${id} is complete`);
    assert.ok(p.aspect > 0 && p.scale > 0, `${id} has guide geometry`);
    const label = recommendedDistanceLabel(id);
    assert.match(label, /^Recommended distance:/);
    assert.doesNotMatch(label, /detected|measured|estimated/i);
    if (expected[id]) assert.equal(p.distance.label, expected[id]);
  }
  assert.match(recommendedDistanceLabel('auto'), /depends on plant size/);
});

test('guides are static: they depend only on profile and visible area, never on the subject', () => {
  for (const id of PROFILE_ORDER) {
    const a = guideRect(id, 1080, 1920);
    const b = guideRect(id, 1080, 1920);
    assert.deepEqual(a, b);
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1 && a.y + a.h <= 1);
  }
  const g = (id) => guideRect(id, 1080, 1920);
  assert.ok((g('wide').w * 1080) / (g('wide').h * 1920) > 1.3, 'wide guide is horizontal');
  assert.ok((g('tall').w * 1080) / (g('tall').h * 1920) < 0.7, 'tall guide is vertical');
  assert.notDeepEqual(g('small'), g('tall'));
});

// ── post-capture validation: severities ────────────────────────────────────
test('a sharp, well-lit photo passes and may be analysed; the result is fully structured', () => {
  const q = assess(plant());
  assert.equal(q.analysisAllowed, true);
  assert.notEqual(q.status, STATUS.FAILED);
  assert.ok(q.algorithmVersion && Array.isArray(q.warnings) && Array.isArray(q.failures) && Array.isArray(q.instructions));
  for (const k of ['blur', 'brightness', 'overexposure', 'underexposure', 'resolution']) {
    assert.ok(q.parameters[k].status, k);
  }
  assert.equal(typeof q.parameters.blur.value, 'number');
  assert.ok(q.parameters.blur.threshold);
});

test('critical, measurable problems fail with a clear reason', () => {
  const blurry = assess(blur(plant(), 6, 4));
  assert.equal(blurry.analysisAllowed, false);
  assert.equal(blurry.parameters.blur.status, STATUS.FAILED);
  assert.ok(blurry.failures.length > 0 && blurry.instructions.length > 0);

  const dark = assess(scale(plant(), 0.12));
  assert.equal(dark.analysisAllowed, false);

  const bright = assess(scale(plant(), 3));
  assert.equal(bright.analysisAllowed, false);

  const tinyImage = assess(plant(), 'capture', { width: 200, height: 150 });
  assert.equal(tinyImage.analysisAllowed, false);

  const corrupted = assessImageQuality({ image: { data: new Uint8ClampedArray(4), width: 0, height: 0 }, mode: 'upload' });
  assert.equal(corrupted.status, STATUS.FAILED);
  assert.equal(corrupted.analysisAllowed, false);
});

test('minor problems warn but still allow analysis', () => {
  const dim = assess(scale(plant(), 0.62));
  assert.equal(dim.analysisAllowed, true);
});

test('heuristic plant localisation can never block a photo: distant, unusual or unfound plants only warn', () => {
  const distant = assess(plant({ rx: 14, ry: 17 })); // plant very small in the frame
  assert.equal(distant.analysisAllowed, true);
  assert.notEqual(distant.parameters.framing.status, STATUS.FAILED);

  const noPlant = assess(texturedBg(W, H, [196, 186, 170], 8, 3));
  assert.equal(noPlant.parameters.subjectVisibility.status, STATUS.WARNING);
  assert.equal(noPlant.analysisAllowed, true);

  const purple = assess(plant({ color: [120, 60, 150] })); // naturally non-green foliage
  assert.equal(purple.analysisAllowed, true);

  const darkFoliage = assess(plant({ color: [20, 70, 28] }));
  assert.equal(darkFoliage.analysisAllowed, true, 'naturally dark foliage is not an invalid image');
});

test('uploads and captures are judged by the same rules', () => {
  for (const img of [plant(), blur(plant(), 6, 4), scale(plant(), 0.12), plant({ rx: 14, ry: 17 })]) {
    const a = assess(img, 'upload');
    const b = assess(img, 'capture');
    assert.equal(a.analysisAllowed, b.analysisAllowed);
    assert.equal(a.status, b.status);
  }
});

test('still-image feedback never uses live camera wording', () => {
  const imgs = [plant({ rx: 14, ry: 17 }), blur(plant(), 6, 4), scale(plant(), 0.12), texturedBg(W, H)];
  for (const img of imgs) {
    const q = assess(img, 'capture');
    const text = [...q.instructions, ...q.failures.map((f) => f.reason), ...q.warnings.map((w) => w.reason)].join(' | ');
    assert.doesNotMatch(text, /Move closer to the plant|Move farther away|Hold your camera|Perfect|Optimal|\d+\s?cm away/i, text);
  }
});
