import test from 'node:test';
import assert from 'node:assert/strict';

import {
  evaluateScanForSave,
  userPlantIdForScan,
  catalogIdForSpecies,
  toHealthStatus,
  parseFrequencyDays,
  inferSunlightKey,
  mapAnalysisToCatalogFields,
  missingCatalogFields,
  MIN_AUTO_SAVE_CONFIDENCE,
} from '../src/pages/GardenDashboard/utils/scanToGarden.js';

const good = { isPlant: true, suggestions: [{ name: 'Ocimum basilicum', probability: 0.9 }] };

test('auto-saves only confident, named plant identifications', () => {
  assert.equal(evaluateScanForSave(good).ok, true);
  assert.deepEqual(evaluateScanForSave({ isPlant: false, suggestions: good.suggestions }), { ok: false, reason: 'not-a-plant' });
  assert.equal(evaluateScanForSave({ isPlant: true, suggestions: [] }).reason, 'no-identification');
  assert.equal(evaluateScanForSave({ isPlant: true, suggestions: [{ name: 'Unknown', probability: 0.9 }] }).reason, 'no-identification');
  assert.equal(evaluateScanForSave({ isPlant: true, suggestions: [{ name: '  ', probability: 0.9 }] }).reason, 'no-identification');
  assert.equal(evaluateScanForSave(null).ok, false);
});

test('confidence threshold is inclusive at the boundary', () => {
  const at = { isPlant: true, suggestions: [{ name: 'X y', probability: MIN_AUTO_SAVE_CONFIDENCE }] };
  const below = { isPlant: true, suggestions: [{ name: 'X y', probability: MIN_AUTO_SAVE_CONFIDENCE - 0.01 }] };
  assert.equal(evaluateScanForSave(at).ok, true);
  assert.equal(evaluateScanForSave(below).reason, 'low-confidence');
});

test('userPlant id is deterministic per scan (retry-safe) and distinct across scans', () => {
  assert.equal(userPlantIdForScan('abc'), userPlantIdForScan('abc'));
  assert.notEqual(userPlantIdForScan('abc'), userPlantIdForScan('abd'));
});

test('catalog id is stable per species and Firestore-safe', () => {
  assert.equal(catalogIdForSpecies('Ocimum basilicum', 'Basil'), 'species_ocimum-basilicum');
  assert.equal(catalogIdForSpecies('', 'Snake Plant!'), 'species_snake-plant');
  assert.equal(catalogIdForSpecies('', ''), 'species_unknown');
  assert.ok(!catalogIdForSpecies('a/b/c', '').includes('/'));
});

test('health status mapping', () => {
  assert.equal(toHealthStatus({ healthStatus: 'Healthy', anomalies: 'None' }), 'HEALTHY');
  assert.equal(toHealthStatus({ healthStatus: 'Healthy', anomalies: 'Leaf spot' }), 'WARNING');
  assert.equal(toHealthStatus({ healthStatus: 'Needs Attention', anomalies: 'None' }), 'WARNING');
  assert.equal(toHealthStatus({ healthStatus: 'Sick' }), 'SICK');
  assert.equal(toHealthStatus(undefined), 'WARNING');
});

test('frequency + sunlight parsing', () => {
  assert.equal(parseFrequencyDays('Every 7-10 days'), 7);
  assert.equal(parseFrequencyDays('Every 4-6 weeks'), 28);
  assert.equal(parseFrequencyDays('as needed'), null);
  assert.equal(inferSunlightKey('Bright indirect light'), 'indirect');
  assert.equal(inferSunlightKey('Full sun'), 'direct');
  assert.equal(inferSunlightKey(''), '');
});

test('analysis → catalog fields omits what the analysis did not provide', () => {
  assert.deepEqual(mapAnalysisToCatalogFields(null), {});
  assert.deepEqual(
    mapAnalysisToCatalogFields({ overview: 'Nice', wateringGuide: { frequency: 'Every 3 days' } }),
    { description: 'Nice', wateringFrequency: 3 },
  );
});

test('catalog backfill only fills empty fields, never overwrites', () => {
  const analysis = { overview: 'New text', wateringGuide: { frequency: 'Every 3 days' }, commonPests: ['aphids'] };
  const existing = { description: 'Curated text', wateringFrequency: 0, pests: [] };
  assert.deepEqual(missingCatalogFields(existing, analysis), { wateringFrequency: 3, pests: ['aphids'] });
  assert.deepEqual(missingCatalogFields({ description: 'x', wateringFrequency: 5, pests: ['a'] }, analysis), {});
});
