import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GEMINI_MODELS,
  classifyGeminiError,
  parseRetryDelaySeconds,
  createModelTracker,
  pickModelsFromList,
  friendlyGeminiError,
  friendlyPlantIdError,
} from '../src/service/geminiModels.js';

test('model list has no non-existent "gemini-3-flash"', () => {
  assert.ok(!DEFAULT_GEMINI_MODELS.includes('gemini-3-flash'));
  assert.ok(DEFAULT_GEMINI_MODELS.includes('gemini-2.5-flash-lite'));
});

test('classifies Gemini errors', () => {
  assert.equal(classifyGeminiError(404), 'notfound');
  assert.equal(classifyGeminiError(503), 'busy');
  assert.equal(classifyGeminiError(429, '"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"'), 'quota');
  assert.equal(classifyGeminiError(429, '"quotaId": "GenerateRequestsPerMinutePerProjectPerModel-FreeTier"'), 'rate');
  assert.equal(classifyGeminiError(400, 'API key not valid. Please pass a valid API key.'), 'key');
  assert.equal(classifyGeminiError(403), 'key');
});

test('reads retryDelay', () => {
  assert.equal(parseRetryDelaySeconds('{"@type":"RetryInfo","retryDelay":"23s"}'), 23);
  assert.equal(parseRetryDelaySeconds('{"retryDelay": "7.4s"}'), 8);
  assert.equal(parseRetryDelaySeconds('nothing'), null);
});

test('tracker skips missing and resting models, never returns empty', () => {
  const t = createModelTracker();
  const list = ['a', 'b', 'c'];
  const now = 1_000_000;
  t.rest('a', 'notfound', now);
  t.rest('b', 'rate', now, 10);
  assert.deepEqual(t.order(list, now + 1000), ['c']);
  assert.deepEqual(t.order(list, now + 11_000), ['b', 'c']);
  t.rest('c', 'busy', now);
  t.rest('b', 'rate', now);
  // everything resting: try the ones that are not missing
  assert.deepEqual(t.order(list, now + 1000), ['b', 'c']);
  t.setDiscovered(['z']);
  assert.equal(t.order(list, now + 10 * 60_000)[0], 'z');
});

test('picks usable Flash models from ListModels', () => {
  const picked = pickModelsFromList({ models: [
    { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.1-flash-image', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-flash-preview-tts', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
    { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
  ] });
  assert.deepEqual(picked, ['gemini-2.5-flash-lite', 'gemini-2.5-flash']);
});

test('friendly messages', () => {
  assert.match(friendlyGeminiError([{ model: 'a', status: 404, kind: 'notfound' }]), /new key/);
  assert.match(friendlyGeminiError([{ model: 'a', status: 429, kind: 'quota' }, { model: 'b', status: 404, kind: 'notfound' }]), /today/);
  assert.match(friendlyGeminiError([{ model: 'a', status: 429, kind: 'rate' }]), /1 minute/);
  assert.equal(friendlyPlantIdError(429, 'The specified api key does not have sufficient number of available credits.'),
    'Plant.id: no credits left on this API key');
});
