import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBox, validateFindings, crossCheckWithMeasurement, measurementNote } from '../src/algorithms/healthAssessment.js';

test('valid fraction boxes pass; arrays are accepted; tiny overflow is clamped', () => {
  assert.deepEqual(validateBox({ x: 0.1, y: 0.2, w: 0.3, h: 0.25 }).bbox, { x: 0.1, y: 0.2, w: 0.3, h: 0.25 });
  assert.deepEqual(validateBox([0.1, 0.2, 0.3, 0.25]).bbox, { x: 0.1, y: 0.2, w: 0.3, h: 0.25 });
  const c = validateBox({ x: 0.8, y: 0.8, w: 0.215, h: 0.2 }).bbox; // 1.015 -> clamped
  assert.ok(c.x + c.w <= 1 + 1e-9);
});

test('percent / pixel units, negatives, NaN and oversized boxes are rejected, never guessed', () => {
  assert.equal(validateBox({ x: 10, y: 20, w: 30, h: 25 }).bbox, null); // looks like percentages
  assert.equal(validateBox({ x: 120, y: 80, w: 200, h: 150 }).bbox, null); // pixels
  assert.equal(validateBox({ x: -0.3, y: 0.1, w: 0.2, h: 0.2 }).bbox, null);
  assert.equal(validateBox({ x: 0.1, y: 0.1, w: NaN, h: 0.2 }).bbox, null);
  assert.equal(validateBox({ x: 0.1, y: 0.1, w: 0.5, h: 0 }).bbox, null);
  assert.equal(validateBox({ x: 0.5, y: 0.5, w: 0.7, h: 0.7 }).reason, 'out_of_range');
  assert.equal(validateBox({ x: 0.0, y: 0.0, w: 1, h: 1 }).reason, 'too_broad');
  assert.equal(validateBox({ x: 0.1, y: 0.1, w: 0.01, h: 0.2 }).reason, 'too_small');
  assert.equal(validateBox('nonsense').bbox, null);
  assert.equal(validateBox(null).reason, 'none');
});

test('issues: name required, severity/probability sanitised, limits applied, duplicates merged', () => {
  const raw = {
    issues: [
      { name: 'Leaf spot', severity: 'SEVERE', probability: 1.7, symptoms: ['brown spots', '', 5], causes: ['fungus'], bbox: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } },
      { name: 'Leaf spot', severity: 'mild', bbox: { x: 0.11, y: 0.11, w: 0.2, h: 0.2 } }, // duplicate box
      { name: '', bbox: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } },
      { name: 'Yellowing', severity: 'catastrophic', bbox: { x: 50, y: 50, w: 10, h: 10 } },
      'junk',
    ],
  };
  const out = validateFindings(raw);
  assert.equal(out.issues.length, 2);
  assert.equal(out.issues[0].severity, 'severe');
  assert.equal(out.issues[0].probability, 1);
  assert.deepEqual(out.issues[0].symptoms, ['brown spots']);
  assert.equal(out.issues[1].name, 'Yellowing');
  assert.equal(out.issues[1].severity, null);
  assert.equal(out.issues[1].bbox, null); // listed, but with NO invented location
  assert.ok(out.dropped.length >= 3);
});

test('imageIndex outside the attached images falls back to the first image; issue cap is enforced', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ name: `Issue ${i}`, imageIndex: 7 }));
  const out = validateFindings({ issues: many }, { imageCount: 2 });
  assert.equal(out.issues.length, 6);
  assert.ok(out.issues.every((i) => i.imageIndex === 0));
});

test('growth observation: must name a known stage with a confidence; flowers/fruit only when explicitly true', () => {
  const ok = validateFindings({ growth: { stage: 'Flowering', confidence: 0.8, visibleFlowers: true, evidence: ['pink petals'] } });
  assert.equal(ok.growth.stage, 'flowering');
  assert.equal(ok.growth.visibleFlowers, true);
  assert.equal(ok.growth.visibleFruit, false);
  assert.equal(validateFindings({ growth: { stage: 'giant', confidence: 0.9 } }).growth, null);
  assert.equal(validateFindings({ growth: { stage: 'seedling' } }).growth, null); // no confidence
  assert.equal(validateFindings({ growth: { stage: 'fruiting', confidence: 0.9, visibleFruit: 'yes' } }).growth.visibleFruit, false);
});

test('garbage input never throws', () => {
  for (const v of [null, undefined, 5, 'x', [], { issues: 'no' }, { issues: [null] }]) assert.doesNotThrow(() => validateFindings(v));
});

test('cross-check with measurement: corroborated only when a RELIABLE measurement overlaps; null otherwise', () => {
  const issues = [{ id: 'a', bbox: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } }, { id: 'b', bbox: null }];
  const disc = { reliable: true, percent: 12, regions: [{ bbox: { x: 0.12, y: 0.12, w: 0.1, h: 0.1 } }] };
  const r = crossCheckWithMeasurement(issues, disc);
  assert.equal(r[0].corroborated, true);
  assert.equal(r[1].corroborated, null);
  const far = crossCheckWithMeasurement([{ id: 'c', bbox: { x: 0.7, y: 0.7, w: 0.2, h: 0.2 } }], disc);
  assert.equal(far[0].corroborated, false);
  assert.equal(crossCheckWithMeasurement(issues, { reliable: false, percent: null })[0].corroborated, null);
});

test('measurement note only exists for a reliable number and never claims disease', () => {
  assert.equal(measurementNote({ reliable: false, percent: null }), '');
  const n = measurementNote({ reliable: true, percent: 8.5 });
  assert.match(n, /8\.5%/);
  assert.match(n, /not a diagnosis/);
});
