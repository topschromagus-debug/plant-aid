// ============================================================
// careGuideAI.js
// When a plant has no care guide (for example, a scanned plant saved
// while the AI analysis was busy), PlantAid asks the AI Assist (Gemini)
// for a short care guide and stores it on the catalog plant. The guide
// is what the automatic care schedule is built from.
// ============================================================

import { callGeminiApi } from '../pages/DiagnosticScan/services/PlantAnalysis';
import { updateDocOnlineFirst, getActiveUserId } from '../offline/offlineStore';
import { sanitizeCareGuide } from './careLogic';

function buildCareGuidePrompt(plant = {}) {
  const name = plant.name || 'Unknown plant';
  const sci = plant.scientificName ? ` (${plant.scientificName})` : '';
  return `You are a plant care expert for beginner home gardeners in the hot, humid Philippine lowlands.
Give a basic care guide for this plant grown in a pot at home: ${name}${sci}.

Return ONLY valid JSON with exactly these keys:
{
  "sunlight": "direct | partial | indirect | low",
  "wateringDays": <integer, typical days between watering>,
  "fertilizerDays": <integer, typical days between fertilizing>,
  "growthDays": <integer, typical days to reach maturity>,
  "pests": ["up to 4 common pests"],
  "diseases": ["up to 4 common diseases"],
  "description": "one or two short sentences in very simple, everyday English"
}`;
}

/** Ask the AI for a care guide. Returns sanitized fields or null. */
export async function fetchCareGuideAI(plant) {
  try {
    const raw = await callGeminiApi(buildCareGuidePrompt(plant));
    const fields = sanitizeCareGuide(raw);
    return Object.keys(fields).length ? fields : null;
  } catch (err) {
    console.warn('[careGuideAI] could not get care guide:', err?.message ?? err);
    return null;
  }
}

/**
 * Fill in the missing care fields of a catalog plant and save them.
 * Never overwrites data the plant already has.
 * @returns {Promise<object|null>} the fields that were added, or null
 */
export async function completeCareGuide(userId = getActiveUserId(), plant) {
  if (!plant?.id) return null;
  const fields = await fetchCareGuideAI(plant);
  if (!fields) return null;
  const missing = Object.fromEntries(
    Object.entries(fields).filter(([key]) => {
      const cur = plant[key];
      return cur === undefined || cur === null || cur === '' || cur === 0 || (Array.isArray(cur) && cur.length === 0);
    }),
  );
  if (!Object.keys(missing).length) return null;
  try {
    await updateDocOnlineFirst(userId, 'plants', plant.id, missing);
  } catch (err) {
    console.warn('[careGuideAI] could not save care guide:', err?.message ?? err);
  }
  return missing;
}
