// ============================================================
// plantLocalizer.js — PlantAid Plant Localisation (heuristic CV)
//
// Finds the main plant-like subject in a frame and returns a real bounding
// box measured from pixels. No ML model is bundled (none that is small and
// reliable enough for low-end phones was available), so this is a
// colour + saliency heuristic:
//
//   1. Foliage colour evidence in HSV:
//        strong  = green / yellow-green foliage
//        weak    = yellow-brown / brown foliage (dry, yellowing, dying
//                  leaves) — accepted ONLY when touching strong evidence,
//                  because brown also matches soil, wood and skin.
//   2. If there is almost no foliage colour (a fully yellow/brown/purple
//      plant), fall back to saliency: pixels that differ from the dominant
//      colour of the frame border. Lower reliability, flagged by `method`.
//   3. Morphological opening/closing, 4-connected components, pick the
//      component with the best (area x centrality) score.
//
// IMPORTANT LIMITS (documented in docs/ALGORITHMS.md):
//   * "Green pixels" alone are NOT treated as proof of a plant: the result
//     carries a heuristic `reliability`, never a species/validity claim.
//     Plant.id's is_plant verdict remains the authority after capture.
//   * A green wall or a green toy will be localised as a subject.
// ============================================================

import {
  rgbToHsv,
  downscaleImage,
  dilate,
  open,
  connectedComponents,
  clamp,
  isValidImage,
} from './pixels.js';

export const LOCALIZER_VERSION = 'loc-1.0.0';

export const LOCALIZER_CONFIG = {
  maxDim: 128,
  minAreaFraction: 0.004, // below this, nothing was found
  fallbackBelowFraction: 0.015, // foliage colour coverage that triggers saliency fallback
  edgeTolerance: 0.015, // bbox within 1.5% of a frame edge counts as touching it
  competingRatio: 0.35,
  minReliability: 0.25,
};

/** @returns {'strong'|'weak'|null} foliage colour class for one pixel */
export function foliageClass(r, g, b) {
  const { h, s, v } = rgbToHsv(r, g, b);
  if (v < 0.12) return null;
  if (h >= 65 && h <= 170 && s >= 0.2) return 'strong'; // green
  if (h >= 50 && h < 65 && s >= 0.3 && v >= 0.3) return 'strong'; // yellow-green
  if (h >= 15 && h < 50 && s >= 0.3 && v <= 0.9) return 'weak'; // yellow / brown
  return null;
}

/**
 * @param {{data,width,height}} img
 * @param {object} [opts] { maxDim, returnMask }
 */
export function locatePlant(img, opts = {}) {
  const cfg = { ...LOCALIZER_CONFIG, ...opts };
  const notFound = (reliability = 0, method = 'none') => ({
    found: false,
    bbox: null,
    areaFraction: 0,
    fill: 0,
    centroid: null,
    touches: { left: false, right: false, top: false, bottom: false },
    competingSubjects: 0,
    method,
    reliability,
    algorithmVersion: LOCALIZER_VERSION,
  });
  if (!isValidImage(img)) return notFound();

  const work = downscaleImage(img, cfg.maxDim);
  const { width: w, height: h, data } = work;
  const n = w * h;
  const dim = Math.max(w, h);

  // 1. colour evidence
  const strong = new Uint8Array(n);
  const weak = new Uint8Array(n);
  let strongCount = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const c = foliageClass(data[i], data[i + 1], data[i + 2]);
    if (c === 'strong') { strong[p] = 1; strongCount++; } else if (c === 'weak') weak[p] = 1;
  }
  const reach = Math.max(2, Math.round(0.06 * dim));
  const strongHalo = dilate(strong, w, h, reach);
  let mask = new Uint8Array(n);
  let maskCount = 0;
  for (let p = 0; p < n; p++) {
    if (strong[p] || (weak[p] && strongHalo[p])) { mask[p] = 1; maskCount++; }
  }

  let method = 'color-vegetation';
  let contrast = maskCount ? strongCount / maskCount : 0;

  // 2. saliency fallback for non-green plants
  if (maskCount / n < cfg.fallbackBelowFraction) {
    const sal = saliencyMask(data, w, h);
    if (sal) {
      mask = sal.mask;
      maskCount = sal.count;
      contrast = sal.contrast;
      method = 'saliency';
    }
  }
  if (maskCount / n < cfg.minAreaFraction) return notFound(0, method);

  // 3. clean, merge fragments, label
  const cleaned = open(mask, w, h, 1);
  const merged = dilate(cleaned, w, h, Math.max(2, Math.round(0.03 * dim)));
  const { labels, components } = connectedComponents(merged, w, h);
  if (!components.length) return notFound(0, method);

  // pixel counts of the cleaned mask per merged component
  const own = new Int32Array(components.length + 1);
  const bounds = components.map(() => ({ minX: w, minY: h, maxX: -1, maxY: -1 }));
  for (let p = 0; p < n; p++) {
    if (!cleaned[p]) continue;
    const id = labels[p];
    if (!id) continue;
    own[id]++;
    const x = p % w;
    const y = (p - x) / w;
    const b = bounds[id - 1];
    if (x < b.minX) b.minX = x;
    if (x > b.maxX) b.maxX = x;
    if (y < b.minY) b.minY = y;
    if (y > b.maxY) b.maxY = y;
  }

  const scored = components
    .map((c) => {
      const px = own[c.id];
      const cx = (c.cx + 0.5) / w - 0.5;
      const cy = (c.cy + 0.5) / h - 0.5;
      const centrality = clamp(1 - Math.hypot(cx, cy) / 0.7, 0, 1);
      return { c, px, score: px * (0.4 + 0.6 * centrality) };
    })
    .filter((s) => s.px > 0)
    .sort((a, b) => b.score - a.score);
  if (!scored.length || scored[0].px / n < cfg.minAreaFraction) return notFound(0, method);

  const best = scored[0];
  const b = bounds[best.c.id - 1];
  const bw = b.maxX - b.minX + 1;
  const bh = b.maxY - b.minY + 1;
  const bbox = { x: b.minX / w, y: b.minY / h, w: bw / w, h: bh / h };
  const areaFraction = best.px / n;
  const fill = best.px / (bw * bh);
  const competing = scored.slice(1).filter((s) => s.px >= best.px * cfg.competingRatio).length;

  const tol = cfg.edgeTolerance;
  const touches = {
    left: bbox.x <= tol,
    top: bbox.y <= tol,
    right: bbox.x + bbox.w >= 1 - tol,
    bottom: bbox.y + bbox.h >= 1 - tol,
  };

  // reliability: coverage + solidity + colour/contrast evidence (heuristic, 0..1)
  const bboxArea = bbox.w * bbox.h;
  let coverageTerm;
  if (bboxArea < 0.004) coverageTerm = 0;
  else if (bboxArea < 0.06) coverageTerm = (bboxArea - 0.004) / (0.06 - 0.004);
  else if (bboxArea <= 0.7) coverageTerm = 1;
  else coverageTerm = clamp(1 - ((bboxArea - 0.7) / 0.3) * 0.7, 0.3, 1);
  const fillTerm = clamp((fill - 0.05) / 0.2, 0, 1);
  const contrastTerm = method === 'saliency' ? clamp(contrast / 0.25, 0, 1) : clamp(contrast / 0.5, 0, 1);
  let reliability = 0.4 * coverageTerm + 0.3 * fillTerm + 0.3 * contrastTerm;
  if (method === 'saliency') reliability *= 0.7;
  if (competing > 0) reliability *= 0.85;
  reliability = clamp(reliability, 0, 1);

  const result = {
    found: reliability >= cfg.minReliability,
    bbox,
    areaFraction,
    fill,
    centroid: { x: (best.c.cx + 0.5) / w, y: (best.c.cy + 0.5) / h },
    touches,
    competingSubjects: competing,
    method,
    reliability,
    algorithmVersion: LOCALIZER_VERSION,
  };
  if (opts.returnMask) {
    const m = new Uint8Array(n);
    for (let p = 0; p < n; p++) if (cleaned[p] && labels[p] === best.c.id) m[p] = 1;
    result.mask = { data: m, width: w, height: h };
  }
  return result;
}

/**
 * Pixels that differ from the dominant colour of the frame border.
 * Returns null when the frame has no distinct foreground.
 */
function saliencyMask(data, w, h) {
  const ring = Math.max(2, Math.round(Math.min(w, h) * 0.08));
  let r = 0;
  let g = 0;
  let b = 0;
  let cnt = 0;
  const addPx = (x, y) => {
    const i = (y * w + x) * 4;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; cnt++;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x < ring || y < ring || x >= w - ring || y >= h - ring) addPx(x, y);
    }
  }
  if (!cnt) return null;
  const mr = r / cnt;
  const mg = g / cnt;
  const mb = b / cnt;
  // border spread (so a textured border does not look like "foreground")
  let varSum = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x < ring || y < ring || x >= w - ring || y >= h - ring) {
        const i = (y * w + x) * 4;
        varSum += (data[i] - mr) ** 2 + (data[i + 1] - mg) ** 2 + (data[i + 2] - mb) ** 2;
      }
    }
  }
  const borderStd = Math.sqrt(varSum / cnt);
  const thr = Math.max(60, 2.5 * borderStd); // RGB distance
  const mask = new Uint8Array(w * h);
  let count = 0;
  let distSum = 0;
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    const d = Math.sqrt((data[i] - mr) ** 2 + (data[i + 1] - mg) ** 2 + (data[i + 2] - mb) ** 2);
    if (d > thr) { mask[p] = 1; count++; distSum += d; }
  }
  const frac = count / (w * h);
  if (frac < 0.03 || frac > 0.85) return null; // nothing distinct, or the border itself is not background
  return { mask, count, contrast: distSum / count / 441 };
}
