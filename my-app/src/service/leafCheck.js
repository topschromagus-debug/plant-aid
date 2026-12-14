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
import { FINDINGS_PROMPT, validateFindings, crossCheckWithMeasurement, measurementNote } from '../algorithms/healthAssessment';

const PROMPT = `You are a plant health inspector. Look ONLY at what is visible in the photo(s) of this plant.
Describe the condition of the leaves and stem. Do not guess things you cannot see.

Return ONLY valid JSON with these keys (plus "issues" and "growth" described below):
{
  "overall": "healthy | mild | serious | dying",
  "leafColor": "${CONDITION_CODES.leafColor.join(' | ')}",
  "leafDamage": "${CONDITION_CODES.leafDamage.join(' | ')}",
  "wilting": "none | wilting",
  "assessable": true or false (false when the photo is too blurry, dark, far away, or does not clearly show the leaves),
  "stem": "${CONDITION_CODES.stem.join(' | ')}",
  "pests": [zero or more of: ${CONDITION_CODES.pests.join(', ')}],
  "observations": ["up to 4 short, simple phrases of what you see, e.g. 'lower leaves are yellow'"],
  "summary": "one short sentence in very simple, everyday English for a beginner, e.g. 'Some old leaves are turning yellow.'"
}

Guide:
- leafColor: yellow-lower = only older/lower leaves yellow; yellow-all = many leaves yellow including new ones; brown-tips = brown dry tips or edges; pale = faded light green; dark-mushy = black or translucent soft leaves.
- leafDamage: dry-crispy = dry, brittle, papery leaves; holes = chewed holes; spots = brown/black spots; sunburn = bleached or scorched patches; curling = curled or cupped leaves.
- assessable: set false instead of guessing when you cannot see the leaves well enough. Never answer "healthy" for a photo you cannot judge.
- overall: dying = most leaves dead, dry, black, or collapsed, or the stem is rotting; serious = many leaves affected; mild = a few leaves affected; healthy = no visible problem.

${FINDINGS_PROMPT}`;

/**
 * @param {File|File[]} files
 * @param {{ discoloration?: object|null }} [ctx]  the app's own colour measurement (hint only)
 * @returns {Promise<object|null>} normalized condition (with validated `findings`), or null if the check failed
 */
export async function checkPlantCondition(files, ctx = {}) {
  try {
    const fileList = Array.isArray(files) ? files : [files];
    const imageParts = await buildImageParts(fileList);
    const note = measurementNote(ctx.discoloration);
    const raw = await callGeminiApi(note ? `${PROMPT}

${note}` : PROMPT, imageParts);
    const condition = normalizeConditionCheck(raw);
    // Structured findings: validated, so a bad box can never reach the screen.
    const f = validateFindings(raw, { imageCount: fileList.length });
    return {
      ...condition,
      findings: {
        version: f.version,
        issues: crossCheckWithMeasurement(f.issues, ctx.discoloration),
        growth: f.growth,
        dropped: f.dropped,
      },
    };
  } catch (err) {
    console.warn('[leafCheck] condition check failed:', err?.message ?? err);
    return null;
  }
}
