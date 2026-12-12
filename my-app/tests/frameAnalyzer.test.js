import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameAnalyzer } from '../src/scan/frameAnalyzer.js';
import { texturedBg, drawPlant, solid } from './helpers/synth.js';

const W = 192;
const H = 256; // portrait
const scene = (rx, ry, over = {}) => drawPlant(texturedBg(W, H, [170, 165, 155], 10), { cx: W / 2, cy: H / 2, rx, ry, ...over });

function run(analyzer, img, n, profileId = 'medium', purposeId = 'identify') {
  let out;
  for (let i = 0; i < n; i++) out = analyzer.analyze({ image: img, frameW: W * 4, frameH: H * 4, profileId, purposeId });
  return out;
}

test('tiny plant -> "Move closer" only after it persists (no flicker)', () => {
  const a = createFrameAnalyzer();
  const first = run(a, scene(14, 18), 1);
  assert.notEqual(first.feedback.key, 'too_small'); // one frame never changes the message
  const settled = run(a, scene(14, 18), 4);
  assert.equal(settled.feedback.key, 'too_small');
  assert.equal(settled.feedback.message, 'Move closer to the plant.');
  assert.equal(settled.feedback.ready, false);
});

test('well-framed plant becomes "Ready to capture." only after consecutive good frames', () => {
  const a = createFrameAnalyzer();
  const img = scene(48, 64);
  const early = run(a, img, 2);
  assert.equal(early.feedback.ready, false);
  const late = run(a, img, 10);
  assert.equal(late.framing.state, 'ok');
  assert.equal(late.feedback.ready, true);
  assert.equal(late.feedback.message, 'Ready to capture.');
});

test('no plant in view -> "No plant detected."', () => {
  const a = createFrameAnalyzer();
  const out = run(a, texturedBg(W, H, [170, 165, 155], 10), 6);
  assert.equal(out.feedback.key, 'no_subject');
  assert.equal(out.subject.found, false);
});

test('a dark frame is reported as a lighting problem, never "ready"', () => {
  const a = createFrameAnalyzer();
  const dark = drawPlant(solid(W, H, [12, 12, 12]), { cx: W / 2, cy: H / 2, rx: 48, ry: 64, color: [10, 30, 10] });
  const out = run(a, dark, 8);
  assert.notEqual(out.feedback.key, 'ready');
  assert.equal(out.analysisAllowed, false);
});

test('result is small and structured-cloneable (safe to post from a worker)', () => {
  const a = createFrameAnalyzer();
  const out = run(a, scene(48, 64), 3);
  assert.doesNotThrow(() => structuredClone(out));
  assert.ok(JSON.stringify(out).length < 2000);
});
