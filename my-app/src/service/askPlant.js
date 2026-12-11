// ============================================================
// askPlant.js
// "Ask PlantAid" – the user asks a free question about one of their
// plants (e.g. "Pwede ko bang diligan ng hugas bigas ang oregano?")
// and the AI Assist (Gemini) answers using that plant's care guide.
// ============================================================

import { callGeminiApi } from '../pages/DiagnosticScan/services/PlantAnalysis';
import { sunlightLabel } from '../pages/PlantDetail/services/PlantDetailService';

export const ASK_EXAMPLES = [
  'Pwede ko bang diligan ng hugas bigas?',
  'Gaano karaming araw ang kailangan nito?',
  'Bakit naninilaw ang dahon?',
  'Should I water it if it rained today?',
];

export function buildAskPrompt(question, plant = {}) {
  const facts = [
    plant.name && `Plant: ${plant.name}${plant.scientificName ? ` (${plant.scientificName})` : ''}`,
    plant.sunlight && `Sunlight: ${sunlightLabel(plant.sunlight)}`,
    plant.wateringFrequency && `Watering: every ${plant.wateringFrequency} days`,
    plant.fertilizerFrequency && `Fertilizing: every ${plant.fertilizerFrequency} days`,
    Array.isArray(plant.pests) && plant.pests.length && `Common pests: ${plant.pests.join(', ')}`,
    Array.isArray(plant.diseases) && plant.diseases.length && `Common diseases: ${plant.diseases.join(', ')}`,
  ].filter(Boolean).join('\n');

  return `You are PlantAid, a plant care assistant for beginner home gardeners in the Philippines.
Answer the user's question about their plant.

Known care guide for this plant:
${facts || 'No care guide available.'}

Rules:
- Answer in the SAME language the user used (Filipino/Tagalog, English, or Taglish).
- 2 to 4 short sentences. Use very simple, everyday words a beginner understands. No technical terms (if you must use one, explain it). Practical for home gardening in the Philippines.
- If it is unsafe or you are not sure, say so plainly. Do not invent facts.
- For serious plant problems, suggest asking a local plant expert or agriculturist.

User question: ${String(question).slice(0, 300)}

Return ONLY valid JSON: {"answer": "<your answer>"}`;
}

export async function askAboutPlant(question, plant) {
  const q = String(question || '').trim();
  if (!q) throw new Error('Please type a question first.');
  const result = await callGeminiApi(buildAskPrompt(q, plant));
  const answer = typeof result?.answer === 'string' ? result.answer.trim() : '';
  if (!answer) throw new Error('No answer was returned. Please try again.');
  return answer;
}
