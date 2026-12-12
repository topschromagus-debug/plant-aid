// Synthetic evaluation of the CV algorithms.
// IMPORTANT: scenes are generated with known ground truth. These numbers show
// the algorithms behave as designed on controlled scenes. They are NOT accuracy
// on real plant photos (no real-photo dataset has been evaluated).
//   node scripts/eval-synthetic.mjs
import { texturedBg, drawPlant, blur, bboxIou, scaleBrightness, rng, GREEN, YELLOW } from '../tests/helpers/synth.js';
import { locatePlant } from '../src/algorithms/plantLocalizer.js';
import { assessImageQuality } from '../src/algorithms/imageQuality.js';
import { measureDiscoloration } from '../src/algorithms/discoloration.js';

const W = 192, H = 256, N = 60;
const r = rng(42);
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// 1. Localizer: IoU with the true plant box
const ious = [];
for (let i = 0; i < N; i++) {
  const rx = 25 + r() * 45, ry = 30 + r() * 60;
  const cx = rx + 10 + r() * (W - 2 * rx - 20), cy = ry + 10 + r() * (H - 2 * ry - 20);
  const img = drawPlant(texturedBg(W, H, [150 + r() * 40, 140 + r() * 40, 130 + r() * 40], 10, i + 1), { cx, cy, rx, ry, seed: i + 3 });
  const s = locatePlant(img, { maxDim: 128 });
  const truth = { x: (cx - rx) / W, y: (cy - ry) / H, w: (2 * rx) / W, h: (2 * ry) / H };
  ious.push(s.found ? bboxIou(s.bbox, truth) : 0);
}
console.log(`Localizer  scenes=${N}  mean IoU=${mean(ious).toFixed(3)}  IoU>=0.5: ${(100 * ious.filter((v) => v >= 0.5).length / N).toFixed(0)}%  missed: ${ious.filter((v) => v === 0).length}`);

// 2. Blur / exposure: pass/fail decisions
let sharpOk = 0, blurFail = 0, darkFail = 0, brightFail = 0, n2 = 30;
for (let i = 0; i < n2; i++) {
  const base = drawPlant(texturedBg(W, H, [160, 150, 140], 12, i + 100), { cx: 96, cy: 128, rx: 48, ry: 64, seed: i });
  const size = { width: 1600, height: 1200 };
  const q = (img) => assessImageQuality({ image: img, originalSize: size, mode: 'upload', subject: locatePlant(img, { maxDim: 128 }) });
  if (q(base).parameters.blur.status !== 'failed') sharpOk++;
  if (q(blur(base, 3, 3)).parameters.blur.status === 'failed') blurFail++;
  if (q(scaleBrightness(base, 0.18)).analysisAllowed === false) darkFail++;
  if (q(scaleBrightness(base, 2.6)).analysisAllowed === false) brightFail++;
}
console.log(`Quality    scenes=${n2}  sharp not rejected: ${sharpOk}/${n2}  blurred rejected: ${blurFail}/${n2}  dark rejected: ${darkFail}/${n2}  overexposed rejected: ${brightFail}/${n2}`);

// 3. Discoloration: measured vs TRUE area share of yellow leaf.
// The yellow region is a circular segment of the leaf ellipse; its exact area share is
// (acos(t) - t*sqrt(1-t^2)) / pi, with t = 1 - 2*share  (share = fraction of the ellipse width).
const trueArea = (share) => { const t = 1 - 2 * share; return share === 0 ? 0 : (Math.acos(t) - t * Math.sqrt(1 - t * t)) / Math.PI * 100; };
const rows = [];
for (const share of [0, 0.05, 0.1, 0.2, 0.3, 0.4]) {
  const got = [];
  for (let k = 0; k < 6; k++) {
    const img = drawPlant(texturedBg(W, H, [170, 165, 155], 8, k + 7), {
      cx: 96, cy: 128, rx: 60, ry: 80, seed: k,
      colorAt: (nx) => (nx > 1 - 2 * share ? YELLOW : GREEN),
    });
    const m = measureDiscoloration(img, {});
    if (m.reliable) got.push(m.percent);
  }
  const truth = trueArea(share);
  rows.push({ truth, got: mean(got), n: got.length });
}
console.log('Discolor   true area % -> measured % (mean of 6 scenes, reliable results)');
for (const r2 of rows) console.log(`           ${r2.truth.toFixed(1).padStart(5)} -> ${r2.got.toFixed(1).padStart(5)}   abs error ${Math.abs(r2.got - r2.truth).toFixed(1)} pts  (n=${r2.n})`);
console.log(`           mean abs error ${mean(rows.map((x) => Math.abs(x.got - x.truth))).toFixed(2)} points`);
