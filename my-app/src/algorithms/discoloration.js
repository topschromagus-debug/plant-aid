// ============================================================
// discoloration.js — PlantAid Computer-Vision Discoloration Algorithm
//
//   D = (Ad / Al) x 100
//
//   Ad = pixels classified as discoloured leaf (yellowing, browning, dark
//        necrotic spots) after morphological noise removal
//   Al = pixels of the segmented VISIBLE leaf area
//
// Every number comes from the photo's pixels. Gemini is never asked to
// invent it. When the leaf area cannot be segmented reliably the function
// returns percent = null and a reason; callers must NOT show a number then.
//
// What D is NOT: it is not an overall plant-health score, a disease
// probability or a disease-severity grade. It is the share of visible
// foliage whose colour is yellow/brown/dark in this one photo.
//
// Pipeline:
//   1. HSV colour classes (healthy green / yellow / brown / dark-grey)
//   2. Leaf mask = green + yellow + brown that touches foliage
//   3. Discoloured mask = (yellow | brown | dark) inside the leaf mask
//   4. Morphological opening (speckle) + connected components
//      (drop regions smaller than the minimum area)
//   5. Reliability gate (enough leaf pixels, green anchor, exposure)
// ============================================================

import {
  rgbToHsv,
  downscaleImage,
  dilate,
  open,
  close,
  connectedComponents,
  isValidImage,
} from './pixels.js';

export const DISCOLOR_VERSION = 'disc-1.0.0';

export const DISCOLOR_CONFIG = {
  maxDim: 384,
  minLeafPixels: 800, // at the working resolution
  minLeafFraction: 0.03, // of the frame
  minHealthyShareOfLeaf: 0.05, // a green anchor must exist
  maxBrownMassVsHealthy: 0.4, // bigger brown masses are probably soil/pot
  minBrownPerimeterContact: 0.2,
  minRegionFraction: 0.0004, // of the frame
};

const CAUTIONS = [
  'Measured from this photo only. Lighting, camera angle and distance change the result.',
  'Plants that are naturally yellow, red, purple or variegated can read as discoloured.',
  'This is the share of visible leaf that looks yellow, brown or dark. It is not a health score or a diagnosis.',
];

function classify(r, g, b) {
  const { h, s, v } = rgbToHsv(r, g, b);
  if (v >= 0.15 && s >= 0.2 && h >= 58 && h <= 170) return 'healthy';
  if (v >= 0.45 && s >= 0.35 && h >= 38 && h < 58) return 'yellow';
  if (v >= 0.12 && v <= 0.65 && s >= 0.25 && h >= 8 && h < 38) return 'brown';
  if (v < 0.22 && s < 0.3) return 'dark';
  return null;
}

/**
 * @param {{data,width,height}} img
 * @param {object} [opts]
 * @param {{x:number,y:number,w:number,h:number}} [opts.roi]  normalised subject box (restrict the measurement)
 * @param {object} [opts.quality]  assessImageQuality() result; failed quality => unreliable
 */
export function measureDiscoloration(img, opts = {}) {
  const cfg = { ...DISCOLOR_CONFIG, ...(opts.config || {}) };
  const unreliable = (reason, extra = {}) => ({
    algorithmVersion: DISCOLOR_VERSION,
    percent: null,
    reliable: false,
    reason,
    leafPixels: extra.leafPixels ?? 0,
    discoloredPixels: extra.discoloredPixels ?? 0,
    breakdown: extra.breakdown ?? { yellow: 0, brown: 0, dark: 0 },
    regions: [],
    cautions: CAUTIONS,
  });

  if (!isValidImage(img)) return unreliable('The image could not be read.');
  if (opts.quality && opts.quality.status === 'failed') {
    return unreliable('The photo quality is too low to measure colours reliably.');
  }

  const work = downscaleImage(img, cfg.maxDim);
  const { width: w, height: h, data } = work;
  const n = w * h;
  const dim = Math.max(w, h);

  // restrict to the subject box if given
  let x0 = 0, y0 = 0, x1 = w, y1 = h;
  if (opts.roi) {
    x0 = Math.max(0, Math.floor(opts.roi.x * w));
    y0 = Math.max(0, Math.floor(opts.roi.y * h));
    x1 = Math.min(w, Math.ceil((opts.roi.x + opts.roi.w) * w));
    y1 = Math.min(h, Math.ceil((opts.roi.y + opts.roi.h) * h));
  }

  const healthy = new Uint8Array(n);
  const yellow = new Uint8Array(n);
  const brown = new Uint8Array(n);
  const dark = new Uint8Array(n);
  let healthyCount = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const p = y * w + x;
      const i = p * 4;
      const c = classify(data[i], data[i + 1], data[i + 2]);
      if (c === 'healthy') { healthy[p] = 1; healthyCount++; } else if (c === 'yellow') yellow[p] = 1;
      else if (c === 'brown') brown[p] = 1;
      else if (c === 'dark') dark[p] = 1;
    }
  }

  // Foliage anchor: green + yellow. Brown only counts if it belongs to foliage.
  const anchor = new Uint8Array(n);
  for (let p = 0; p < n; p++) if (healthy[p] || yellow[p]) anchor[p] = 1;
  const reach = Math.max(2, Math.round(0.012 * dim));
  const anchorHalo = dilate(anchor, w, h, reach);

  // Brown regions: keep only those touching foliage and not huge (soil/pot).
  const brownMask = new Uint8Array(n);
  {
    const cand = open(brown, w, h, 1);
    const { labels, components } = connectedComponents(cand, w, h);
    const contact = new Int32Array(components.length + 1);
    const perim = new Int32Array(components.length + 1);
    for (let p = 0; p < n; p++) {
      const id = labels[p];
      if (!id) continue;
      const x = p % w;
      const y = (p - x) / w;
      let edge = false;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      else if (!cand[p - 1] || !cand[p + 1] || !cand[p - w] || !cand[p + w]) edge = true;
      if (!edge) continue;
      perim[id]++;
      if (anchorHalo[p]) contact[id]++;
    }
    const anchorCount = anchor.reduce((s, v) => s + v, 0);
    const keepBrown = new Set();
    for (const c of components) {
      const touch = perim[c.id] ? contact[c.id] / perim[c.id] : 0;
      const tooBig = anchorCount > 0 && c.area > cfg.maxBrownMassVsHealthy * anchorCount;
      if (touch >= cfg.minBrownPerimeterContact && !tooBig) keepBrown.add(c.id);
    }
    for (let p = 0; p < n; p++) if (labels[p] && keepBrown.has(labels[p])) brownMask[p] = 1;
  }

  // Leaf mask before dark spots (so black spots must be ENCLOSED by foliage)
  const leaf0 = new Uint8Array(n);
  for (let p = 0; p < n; p++) if (anchor[p] || brownMask[p]) leaf0[p] = 1;
  const leafClosed = close(open(leaf0, w, h, 1), w, h, Math.max(2, Math.round(0.015 * dim)));

  const darkMask = new Uint8Array(n);
  for (let p = 0; p < n; p++) if (dark[p] && leafClosed[p]) darkMask[p] = 1;

  const leaf = new Uint8Array(n);
  for (let p = 0; p < n; p++) if (leaf0[p] || darkMask[p]) leaf[p] = 1;
  const leafClean = open(leaf, w, h, 1);

  // Discoloured pixels within the leaf mask, speckle removed
  const disc0 = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    if (leafClean[p] && (yellow[p] || brownMask[p] || darkMask[p])) disc0[p] = 1;
  }
  const discOpen = open(disc0, w, h, 1);
  const minRegion = Math.max(6, Math.round(cfg.minRegionFraction * n));
  const { labels, components } = connectedComponents(discOpen, w, h);
  const keep = new Set(components.filter((c) => c.area >= minRegion).map((c) => c.id));
  const disc = new Uint8Array(n);
  let Ad = 0;
  const breakdown = { yellow: 0, brown: 0, dark: 0 };
  for (let p = 0; p < n; p++) {
    if (!keep.has(labels[p])) continue;
    disc[p] = 1;
    Ad++;
    if (darkMask[p]) breakdown.dark++;
    else if (brownMask[p]) breakdown.brown++;
    else breakdown.yellow++;
  }

  let Al = 0;
  let lightSum = 0;
  for (let p = 0; p < n; p++) {
    if (leafClean[p] || disc[p]) {
      Al++;
      const i = p * 4;
      lightSum += Math.max(data[i], data[i + 1], data[i + 2]) / 255;
    }
  }
  // Ad can never exceed Al (disc is a subset of leafClean by construction, but be explicit)
  const AdFinal = Math.min(Ad, Al);

  // Reliability gate
  if (Al < Math.max(cfg.minLeafPixels, cfg.minLeafFraction * n)) {
    return unreliable('Not enough visible leaf area could be found in the photo.', { leafPixels: Al, discoloredPixels: AdFinal, breakdown });
  }
  if (healthyCount / Al < cfg.minHealthyShareOfLeaf) {
    return unreliable('No healthy green foliage was found to compare against, so a percentage would be misleading.', { leafPixels: Al, discoloredPixels: AdFinal, breakdown });
  }
  const meanV = Al ? lightSum / Al : 0;
  if (meanV < 0.2 || meanV > 0.95) {
    return unreliable('The leaves are too dark or too bright in this photo to measure colour reliably.', { leafPixels: Al, discoloredPixels: AdFinal, breakdown });
  }

  const regions = components
    .filter((c) => keep.has(c.id))
    .sort((a, b) => b.area - a.area)
    .slice(0, 5)
    .map((c) => ({
      bbox: { x: c.minX / w, y: c.minY / h, w: (c.maxX - c.minX + 1) / w, h: (c.maxY - c.minY + 1) / h },
      pixels: c.area,
      shareOfLeaf: c.area / Al,
    }));

  return {
    algorithmVersion: DISCOLOR_VERSION,
    percent: Math.round((AdFinal / Al) * 1000) / 10,
    reliable: true,
    reason: null,
    leafPixels: Al,
    discoloredPixels: AdFinal,
    breakdown,
    regions,
    workingSize: { width: w, height: h },
    cautions: CAUTIONS,
  };
}

/**
 * Cross-check AI-reported issue boxes against measured colour regions.
 * An issue is `corroborated` when its box overlaps a measured region.
 * Boxes and regions use the same normalised {x,y,w,h} frame.
 */
export function corroborateIssues(issues = [], regions = []) {
  return issues.map((issue) => {
    if (!issue?.bbox) return { ...issue, corroborated: null };
    let best = 0;
    for (const r of regions) {
      const x1 = Math.max(issue.bbox.x, r.bbox.x);
      const y1 = Math.max(issue.bbox.y, r.bbox.y);
      const x2 = Math.min(issue.bbox.x + issue.bbox.w, r.bbox.x + r.bbox.w);
      const y2 = Math.min(issue.bbox.y + issue.bbox.h, r.bbox.y + r.bbox.h);
      const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
      const smaller = Math.min(issue.bbox.w * issue.bbox.h, r.bbox.w * r.bbox.h);
      if (smaller > 0) best = Math.max(best, inter / smaller);
    }
    return { ...issue, corroborated: best >= 0.3 };
  });
}
