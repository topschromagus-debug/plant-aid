// PlantAnalysisService.js
// Gemini API integration for deep botanical analysis.
// Called AFTER Plant.id identifies the plant.
// Saves results to the new `plantAnalysis` Firestore collection.

import {
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebase';
import {buildGeminiPrompt} from './buildGeminiPrompt'
const GEMINI_API_KEY = (import.meta.env.VITE_GEMINI_API_KEY || '').trim().replace(/^['"]|['"]$/g, '');
const GEMINI_BASE    = 'https://generativelanguage.googleapis.com/v1beta/models';

import {GEMINI_MODELS} from '../constant/gemeni_model'
import {
  classifyGeminiError,
  isSkippable,
  parseRetryDelaySeconds,
  createModelTracker,
  pickModelsFromList,
  friendlyGeminiError,
} from '../../../service/geminiModels'




// ─────────────────────────────────────────────────────────────
// 2. CALL GEMINI API  (with model rotation on 429)
// ─────────────────────────────────────────────────────────────


async function tryModel(model, prompt, imageParts = []) {
  const url = `${GEMINI_BASE}/${model}:generateContent?key=${GEMINI_API_KEY}`;

  const response = await fetch(url, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, ...imageParts] }],
      generationConfig: {
        temperature:      0.3,
        // Room for "thinking" models (2.5 Flash, 3.x) so the JSON is not cut off
        maxOutputTokens:  8192,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    const kind    = classifyGeminiError(response.status, errText);

    if (kind === 'key') {
      // Show Google's own reason and the last 4 characters of the key that
      // the app is actually using, so it is easy to see if the new key loaded.
      let reason = '';
      try { reason = JSON.parse(errText)?.error?.message || ''; } catch { reason = ''; }
      const tail = String(GEMINI_API_KEY || '').trim().slice(-4) || 'none';
      console.error('[PlantAnalysis] Gemini key rejected:', response.status, reason);
      throw new Error(
        `Gemini rejected the API key (key ending in ${tail}): ${reason.slice(0, 160) || response.status}. Check VITE_GEMINI_API_KEY in my-app/.env, then restart npm run dev.`,
      );
    }

    // 404 = model not available, 429 = limit reached, 500/503 = busy.
    // All of these are skippable: try the next model.
    if (isSkippable(kind)) {
      console.warn(`[PlantAnalysis] ${response.status} (${kind}) on model "${model}" — trying next model...`);
      const err        = new Error(`${response.status} on ${model}`);
      err.is429        = true; // reuse flag for any skippable error
      err.kind         = kind;
      err.status       = response.status;
      err.model        = model;
      err.retrySeconds = parseRetryDelaySeconds(errText);
      throw err;
    }

    throw new Error(`Gemini API error (${model}): ${response.status} — ${errText.slice(0, 300)}`);
  }

  const data    = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  console.log(`[PlantAnalysis] ✓ Model "${model}" responded. Preview:`, rawText.slice(0, 120));

const cleaned = rawText
  .replace(/^```json\s*/i, '')
  .replace(/^```\s*/i, '')
  .replace(/\s*```$/i, '')
  .replace(/,(\s*[}\]])/g, '$1')
  .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    console.error('[PlantAnalysis] JSON parse error. Raw text:', rawText);
    const err   = new Error('Gemini returned invalid JSON. Try scanning again.');
    err.badJson = true; // try the next model
    err.model   = model;
    throw err;
  }
}


// Remembers, for this session, which models are missing or resting.
const modelTracker = createModelTracker();
let discoveryTried = false;

/** Ask Google which Flash models this API key can use (once per session). */
async function discoverModels() {
  if (discoveryTried) return [];
  discoveryTried = true;
  try {
    const res = await fetch(`${GEMINI_BASE}?key=${GEMINI_API_KEY}&pageSize=200`);
    if (!res.ok) return [];
    const models = pickModelsFromList(await res.json());
    modelTracker.setDiscovered(models);
    console.log('[PlantAnalysis] Models available for this key:', models);
    return models;
  } catch {
    return [];
  }
}

async function tryModels(models, prompt, imageParts, attempts) {
  for (const model of models) {
    try {
      const result = await tryModel(model, prompt, imageParts);
      console.log(`[PlantAnalysis] Successfully used model: "${model}"`);
      return { ok: true, result };
    } catch (err) {
      if (err.badJson) {
        attempts.push({ model, status: 'bad JSON', kind: 'other' });
        continue;
      }
      if (!err.is429) throw err;
      attempts.push({ model, status: err.status, kind: err.kind, retrySeconds: err.retrySeconds });
      modelTracker.rest(model, err.kind, Date.now(), err.retrySeconds);
    }
  }
  return { ok: false };
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function callGeminiApi(prompt, imageParts = []) {
  if (!GEMINI_API_KEY) {
    throw new Error('[PlantAnalysis] VITE_GEMINI_API_KEY is not set in your .env file.');
  }

  const attempts = [];

  // 1. Known models (skipping ones that are missing or resting)
  let run = await tryModels(modelTracker.order(GEMINI_MODELS), prompt, imageParts, attempts);
  if (run.ok) return run.result;

  // 2. Some names were missing (404): ask Google which models this key has
  if (attempts.some((a) => a.kind === 'notfound')) {
    const tried = new Set(attempts.map((a) => a.model));
    const extra = (await discoverModels()).filter((m) => !tried.has(m));
    if (extra.length) {
      run = await tryModels(extra, prompt, imageParts, attempts);
      if (run.ok) return run.result;
    }
  }

  // 3. Only a short per-minute limit: wait once (max 15 s), then retry
  const rateOnly = attempts.length && attempts.every((a) => a.kind === 'rate' || a.kind === 'notfound');
  const delays   = attempts.map((a) => a.retrySeconds).filter((n) => Number.isFinite(n));
  const shortest = delays.length ? Math.min(...delays) : null;
  if (rateOnly && shortest !== null && shortest <= 15) {
    console.warn(`[PlantAnalysis] Waiting ${shortest}s for the Gemini rate limit...`);
    await wait(shortest * 1000 + 500);
    const retry = attempts.filter((a) => a.kind === 'rate').map((a) => a.model);
    run = await tryModels(retry, prompt, imageParts, []);
    if (run.ok) return run.result;
  }

  throw new Error(friendlyGeminiError(attempts));
}


// ─────────────────────────────────────────────────────────────
// 3. SAVE TO FIRESTORE  (plantAnalysis collection)
// ─────────────────────────────────────────────────────────────

export async function savePlantAnalysis(userId, scanId, commonName, scientificName, analysis) {
  const docRef = await addDoc(collection(db, 'plantAnalysis'), {
    userId,
    scanId,
    commonName,
    scientificName,

    overview:           analysis.overview           ?? '',

    plantType:          analysis.plantType           ?? 'Unknown',
    category:            analysis.category            ?? 'Unknown',
    family:              analysis.family              ?? 'Unknown',
    genus:                analysis.genus                ?? 'Unknown',

    careDifficulty:     analysis.careDifficulty     ?? 'Moderate',
    gardeningMethod:    analysis.gardeningMethod    ?? '',
    wateringGuide:      analysis.wateringGuide      ?? {},
    sunlightGuide:      analysis.sunlightGuide      ?? {},
    soilGuide:          analysis.soilGuide          ?? {},
    fertilizingGuide:   analysis.fertilizingGuide   ?? {},
    commonPests:        analysis.commonPests        ?? [],
    pestControl:        analysis.pestControl        ?? '',
    diseaseManagement:  analysis.diseaseManagement  ?? '',
    propagationMethods: analysis.propagationMethods ?? [],
    growthTimeline:     analysis.growthTimeline     ?? {},
    harvestTips:        analysis.harvestTips        ?? null,
    companionPlants:    analysis.companionPlants    ?? [],
    toxicity:           analysis.toxicity           ?? { istoxic: false, toxicTo: [], details: null },
    climateSuitability: analysis.climateSuitability ?? '',
    quickTips:          analysis.quickTips          ?? [],

    createdAt: serverTimestamp(),
  });

  return docRef.id;
}


// ─────────────────────────────────────────────────────────────
// 4. FETCH ANALYSIS
// ─────────────────────────────────────────────────────────────

export async function fetchAnalysisByScanId(scanId) {
  const q = query(
    collection(db, 'plantAnalysis'),
    where('scanId', '==', scanId),
    limit(1),
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() };
}

export async function fetchRecentAnalyses(userId, maxItems = 5) {
  const q = query(
    collection(db, 'plantAnalysis'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(maxItems),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}


export async function fetchAnalysisById(analysisId) {
  const snap = await getDoc(doc(db, 'plantAnalysis', analysisId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}


// ─────────────────────────────────────────────────────────────
// 5. FULL ANALYSIS PIPELINE
// ─────────────────────────────────────────────────────────────


export async function runAnalysisPipeline(userId, scanId, plantIdResult) {
  const top            = plantIdResult.suggestions?.[0];
  const commonName     = top?.commonNames?.[0] || top?.name || 'Unknown Plant';
  const scientificName = top?.name || '';

  const prompt = buildGeminiPrompt(plantIdResult);

  const analysis = await callGeminiApi(prompt);
  if (top?.taxonomy) {
    if (!analysis.family || analysis.family === 'Unknown') analysis.family = top.taxonomy.family || 'Unknown';
    if (!analysis.genus  || analysis.genus  === 'Unknown') analysis.genus  = top.taxonomy.genus  || 'Unknown';
  }

  const analysisId = await savePlantAnalysis(
    userId,
    scanId ?? '',
    commonName,
    scientificName,
    analysis,
  );

  return { analysisId, analysis };
}




export function getDifficultyConfig(difficulty) {
  switch (difficulty) {
    case 'Easy':
      return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' };
    case 'Advanced':
      return { bg: 'bg-red-50',     text: 'text-red-700',     border: 'border-red-200'     };
    default:
      return { bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200'   };
  }
}