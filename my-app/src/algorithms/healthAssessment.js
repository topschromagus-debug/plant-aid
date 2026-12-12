// Validation of Gemini's STRUCTURED health findings.
//
// Gemini is an external capability (not an original PlantAid algorithm). What
// IS original here is the strict validation layer: nothing the model says is
// shown or stored until it passes these checks, and a location (bounding box)
// is only kept when it is a plausible, normalised box. A missing or invalid
// box means "this issue has no location": the issue is still listed, but no
// box is ever invented or guessed.
//
// Pure module: no DOM, no network.

import { corroborateIssues } from './discoloration.js';
import { OBSERVED_STAGES } from './growthAssessment.js';

export const FINDINGS_VERSION = 'findings-1.0.0';

export const FINDINGS_LIMITS = {
  maxIssues: 6,
  minBoxSide: 0.03, // a box thinner than 3% of the image is not a usable location
  maxBoxArea: 0.9, // a box covering ~everything says nothing about WHERE
  edgeTolerance: 0.02, // tiny overflow past 0..1 is clamped, larger is rejected
  duplicateIou: 0.7,
};

const SEVERITIES = ['mild', 'moderate', 'severe'];

/** Instruction block appended to the Gemini prompt. */
export const FINDINGS_PROMPT = `
Also return these two keys in the same JSON object:

"issues": an array (empty when nothing is wrong) of at most ${FINDINGS_LIMITS.maxIssues} visible problems. Each:
  {
    "name": "short name, e.g. Leaf spot",
    "severity": "mild | moderate | severe",
    "probability": 0 to 1,
    "symptoms": ["up to 3 short visible signs"],
    "causes": ["up to 3 possible causes, phrased as possibilities, e.g. 'overwatering'"],
    "imageIndex": 0,
    "bbox": { "x": 0.12, "y": 0.30, "w": 0.20, "h": 0.15 }
  }
  - bbox is the tight box around the affected area, as FRACTIONS of that image (0 to 1): x,y = top-left corner, w,h = size.
  - Give "bbox": null when you cannot point to a specific area. NEVER guess a box.
  - imageIndex = which attached image (0 = first).

"growth": what stage this plant is visibly in (null when you cannot tell):
  {
    "stage": "seedling | vegetative | established | budding | flowering | fruiting | dormant",
    "confidence": 0 to 1,
    "visibleFlowers": true or false,
    "visibleFruit": true or false,
    "evidence": ["up to 3 short visible reasons"]
  }
  - Only say flowering/budding if flowers/buds are VISIBLE; only say fruiting if fruit is VISIBLE.
`.trim();

const clamp01 = (n) => Math.min(1, Math.max(0, Number(n)));
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const strList = (v, n, max) => (Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : []);

function iou(a, b) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const uni = a.w * a.h + b.w * b.h - inter;
  return uni > 0 ? inter / uni : 0;
}

/**
 * Validate one box. Returns { bbox } or { bbox: null, reason }.
 * Accepts {x,y,w,h} or [x,y,w,h]. Values must already be fractions (0..1):
 * percentages or pixels are rejected, never guessed.
 */
export function validateBox(raw, L = FINDINGS_LIMITS) {
  if (raw == null) return { bbox: null, reason: 'none' };
  let b;
  if (Array.isArray(raw) && raw.length === 4) b = { x: raw[0], y: raw[1], w: raw[2], h: raw[3] };
  else if (typeof raw === 'object') b = { x: raw.x, y: raw.y, w: raw.w ?? raw.width, h: raw.h ?? raw.height };
  else return { bbox: null, reason: 'malformed' };

  const v = [b.x, b.y, b.w, b.h].map(Number);
  if (v.some((n) => !Number.isFinite(n))) return { bbox: null, reason: 'malformed' };
  let [x, y, w, h] = v;
  const tol = L.edgeTolerance;
  if (x < -tol || y < -tol || w <= 0 || h <= 0 || x + w > 1 + tol || y + h > 1 + tol || w > 1 + tol || h > 1 + tol) {
    return { bbox: null, reason: 'out_of_range' }; // includes percent/pixel units
  }
  x = Math.max(0, x);
  y = Math.max(0, y);
  w = Math.min(w, 1 - x);
  h = Math.min(h, 1 - y);
  if (w < L.minBoxSide || h < L.minBoxSide) return { bbox: null, reason: 'too_small' };
  if (w * h > L.maxBoxArea) return { bbox: null, reason: 'too_broad' };
  return { bbox: { x, y, w, h } };
}

/**
 * @param {object} raw          Gemini's parsed JSON ({ issues, growth, ... })
 * @param {{ imageCount?: number }} [opts]
 * @returns {{ version:string, issues:object[], growth:object|null, dropped:string[] }}
 */
export function validateFindings(raw, { imageCount = 1 } = {}) {
  const dropped = [];
  const out = { version: FINDINGS_VERSION, issues: [], growth: null, dropped };
  if (!raw || typeof raw !== 'object') return out;

  const list = Array.isArray(raw.issues) ? raw.issues : [];
  for (const item of list.slice(0, FINDINGS_LIMITS.maxIssues * 2)) {
    if (out.issues.length >= FINDINGS_LIMITS.maxIssues) break;
    if (!item || typeof item !== 'object') { dropped.push('not an object'); continue; }
    const name = str(item.name, 60);
    if (!name) { dropped.push('no name'); continue; }
    const p = Number(item.probability);
    const idxRaw = Number(item.imageIndex);
    const imageIndex = Number.isInteger(idxRaw) && idxRaw >= 0 && idxRaw < imageCount ? idxRaw : 0;
    const box = validateBox(item.bbox);
    if (box.bbox === null && box.reason !== 'none') dropped.push(`${name}: box ${box.reason}`);

    // The same problem boxed twice at the same place is one problem.
    if (box.bbox && out.issues.some((o) => o.bbox && o.imageIndex === imageIndex && o.name.toLowerCase() === name.toLowerCase() && iou(o.bbox, box.bbox) >= FINDINGS_LIMITS.duplicateIou)) {
      dropped.push(`${name}: duplicate`);
      continue;
    }
    out.issues.push({
      id: `issue-${out.issues.length + 1}`,
      name,
      severity: SEVERITIES.includes(String(item.severity).toLowerCase()) ? String(item.severity).toLowerCase() : null,
      probability: Number.isFinite(p) ? clamp01(p) : null,
      symptoms: strList(item.symptoms, 3, 80),
      causes: strList(item.causes, 3, 80),
      imageIndex,
      bbox: box.bbox ?? null,
    });
  }

  const g = raw.growth;
  if (g && typeof g === 'object') {
    const stage = String(g.stage ?? '').toLowerCase();
    const confidence = Number(g.confidence);
    if (OBSERVED_STAGES.includes(stage) && Number.isFinite(confidence)) {
      out.growth = {
        stage,
        confidence: clamp01(confidence),
        visibleFlowers: g.visibleFlowers === true,
        visibleFruit: g.visibleFruit === true,
        evidence: strList(g.evidence, 3, 100),
      };
    } else {
      dropped.push('growth: invalid');
    }
  }
  return out;
}

/** Add the measured-colour cross-check to each issue (true / false / null = no box to compare). */
export function crossCheckWithMeasurement(issues, discoloration) {
  const regions = discoloration?.reliable ? discoloration.regions ?? [] : [];
  if (!regions.length) return issues.map((i) => ({ ...i, corroborated: null }));
  return corroborateIssues(issues, regions);
}

/** One neutral sentence for the prompt, or '' when there is no reliable measurement. */
export function measurementNote(discoloration) {
  if (!discoloration?.reliable || !Number.isFinite(discoloration.percent)) return '';
  return `For reference, the app's own colour measurement found about ${discoloration.percent}% of the visible leaf area discolored (yellow/brown/dark). It is only a colour measurement, not a diagnosis. Use it only as a hint; report only what you can see.`;
}
