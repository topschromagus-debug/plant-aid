// ============================================================
// leafCheck.js
// AI visual check of the photo: leaf color (e.g. yellowing), leaf
// damage (dry, spots, holes), wilting, stem condition, visible pests,
// and how serious it is (up to "the plant may be dying").
// Runs on every scan (Diagnose and Quick Scan) using Gemini vision.
// ============================================================

import { callGeminiApi } from '../pages/DiagnosticScan/services/PlantAnalysis';
import { buildImageParts } from '../pages/DiagnosticScan/services/geminiIdentifyFallback';
import { normalizeConditionCheck, CONDITION_CODES } from './plantProblems';

const PROMPT = `You are a plant health inspector. Look ONLY at what is visible in the photo(s) of this plant.
Describe the condition of the leaves and stem. Do not guess things you cannot see.

Return ONLY valid JSON with exactly these keys:
{
  "overall": "healthy | mild | serious | dying",
  "leafColor": "${CONDITION_CODES.leafColor.join(' | ')}",
  "leafDamage": "${CONDITION_CODES.leafDamage.join(' | ')}",
  "wilting": "none | wilting",
  "stem": "${CONDITION_CODES.stem.join(' | ')}",
  "pests": [zero or more of: ${CONDITION_CODES.pests.join(', ')}],
  "observations": ["up to 4 short, simple phrases of what you see, e.g. 'lower leaves are yellow'"],
  "summary": "one short sentence in very simple, everyday English for a beginner, e.g. 'Some old leaves are turning yellow.'"
}

Guide:
- leafColor: yellow-lower = only older/lower leaves yellow; yellow-all = many leaves yellow including new ones; brown-tips = brown dry tips or edges; pale = faded light green; dark-mushy = black or translucent soft leaves.
- leafDamage: dry-crispy = dry, brittle, papery leaves; holes = chewed holes; spots = brown/black spots; sunburn = bleached or scorched patches; curling = curled or cupped leaves.
- overall: dying = most leaves dead, dry, black, or collapsed, or the stem is rotting; serious = many leaves affected; mild = a few leaves affected; healthy = no visible problem.`;

/** @returns {Promise<object|null>} normalized condition, or null if the check failed */
export async function checkPlantCondition(files) {
  try {
    const imageParts = await buildImageParts(Array.isArray(files) ? files : [files]);
    const raw = await callGeminiApi(PROMPT, imageParts);
    return normalizeConditionCheck(raw);
  } catch (err) {
    console.warn('[leafCheck] condition check failed:', err?.message ?? err);
    return null;
  }
}
