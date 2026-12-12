// ============================================================
// imageQuality.js — PlantAid Image Quality Assessment Algorithm
//
// Pure, dependency-free (runs in the browser, a Web Worker and Node).
// Measures real pixels. It never reports a parameter as passed when it
// could not be measured: those are returned as 'unable'.
//
//   blur            variance of the 3x3 Laplacian (on the subject region
//                   when a subject was found, otherwise the whole frame)
//   brightness      mean luma
//   overexposure    fraction of clipped highlights (luma >= 250)
//   underexposure   fraction of clipped shadows    (luma <= 5)
//   resolution      real image dimensions + pixel size of the subject
//   subjectVisibility, framing, alignment   from the localiser/framing
//   obstruction     not supported (reported as 'unable', non-critical)
// ============================================================

import { downscaleImage, toGray, luma, isValidImage } from './pixels.js';

export const IQ_VERSION = 'iq-2.0.0';

/** PROVISIONAL thresholds. Calibrate per device/profile before relying on them. */
export const IQ_THRESHOLDS = {
  workingDim: 320, // analysis resolution (longest side)
  blur: { fail: 15, warn: 40 }, // Laplacian variance at the working resolution
  brightness: { failLow: 40, warnLow: 60, warnHigh: 205, failHigh: 225 }, // mean luma 0..255
  highlightClip: { warn: 0.1, fail: 0.3 },
  shadowClip: { warn: 0.2, fail: 0.45 },
  resolution: { failMinSide: 320, warnMinSide: 480 },
  subjectDetailPx: { warn: 160, fail: 64 }, // shortest side of the subject in original pixels
};

export const STATUS = Object.freeze({
  PASSED: 'passed',
  WARNING: 'warning',
  FAILED: 'failed',
  UNABLE: 'unable',
  NA: 'not_applicable',
});

// Only measurements of the image itself can block analysis. Heuristic plant localisation cannot.
const CRITICAL = ['blur', 'brightness', 'overexposure', 'underexposure', 'resolution'];

// ── Measurements ─────────────────────────────────────────────

/**
 * Variance of the 3x3 Laplacian response (edge energy). Low = blurry.
 * @param {Float32Array} gray
 * @param {{x0:number,y0:number,x1:number,y1:number}} [roi] inclusive-exclusive pixel box
 */
export function laplacianVariance(gray, w, h, roi) {
  const x0 = Math.max(1, roi ? Math.floor(roi.x0) : 1);
  const y0 = Math.max(1, roi ? Math.floor(roi.y0) : 1);
  const x1 = Math.min(w - 1, roi ? Math.ceil(roi.x1) : w - 1);
  const y1 = Math.min(h - 1, roi ? Math.ceil(roi.y1) : h - 1);
  if (x1 - x0 < 3 || y1 - y0 < 3) return null;
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = y * w + x;
      const l = gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i];
      sum += l;
      sumSq += l * l;
      n++;
    }
  }
  if (!n) return null;
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/** Exposure statistics from an image. */
export function exposureStats(img) {
  const n = img.width * img.height;
  let sum = 0;
  let hi = 0;
  let lo = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const l = luma(img.data[i], img.data[i + 1], img.data[i + 2]);
    sum += l;
    if (l >= 250) hi++;
    if (l <= 5) lo++;
  }
  return { meanLuma: sum / n, highlightFrac: hi / n, shadowFrac: lo / n };
}

// ── Parameter evaluation helpers ─────────────────────────────

const P = (status, extra = {}) => ({ status, ...extra });

function evalBlur(variance, T) {
  if (variance == null) return P(STATUS.UNABLE, { reason: 'Not enough image area to measure sharpness.' });
  const base = { value: round(variance, 1), unit: 'laplacian variance', threshold: T.blur };
  if (variance < T.blur.fail) return P(STATUS.FAILED, base);
  if (variance < T.blur.warn) return P(STATUS.WARNING, base);
  return P(STATUS.PASSED, base);
}

function evalBrightness(mean, T) {
  const b = T.brightness;
  const base = { value: round(mean, 1), unit: 'mean luma (0-255)', threshold: b };
  if (mean < b.failLow) return P(STATUS.FAILED, { ...base, direction: 'dark' });
  if (mean > b.failHigh) return P(STATUS.FAILED, { ...base, direction: 'bright' });
  if (mean < b.warnLow) return P(STATUS.WARNING, { ...base, direction: 'dark' });
  if (mean > b.warnHigh) return P(STATUS.WARNING, { ...base, direction: 'bright' });
  return P(STATUS.PASSED, base);
}

function evalClip(frac, t, unit) {
  const base = { value: round(frac * 100, 1), unit, threshold: { warn: t.warn * 100, fail: t.fail * 100 } };
  if (frac >= t.fail) return P(STATUS.FAILED, base);
  if (frac >= t.warn) return P(STATUS.WARNING, base);
  return P(STATUS.PASSED, base);
}

const round = (n, d = 0) => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};

// ── Main entry ───────────────────────────────────────────────

/**
 * @param {object} args
 * @param {{data,width,height}} args.image          pixels (may already be downscaled)
 * @param {{width:number,height:number}} [args.originalSize]  real capture size
 * @param {'upload'|'capture'} [args.mode]   both are still images and use the same rules
 * @param {object|null} [args.subject]     output of locatePlant()  (null = not run)
 * @param {object|null} [args.framing]     output of evaluateFraming() (null = not run)
 * @param {object} [args.thresholds]
 */
export function assessImageQuality({
  image,
  originalSize,
  mode = 'upload',
  subject = null,
  framing = null,
  thresholds = IQ_THRESHOLDS,
} = {}) {
  const T = thresholds;
  const result = {
    algorithmVersion: IQ_VERSION,
    mode,
    status: STATUS.UNABLE,
    analysisAllowed: false,
    parameters: {},
    failures: [],
    warnings: [],
    instructions: [],
    measurements: {},
  };

  if (!isValidImage(image)) {
    result.parameters.resolution = P(STATUS.FAILED, { reason: 'The image could not be read.' });
    result.failures.push({ parameter: 'resolution', reason: 'The image could not be read.', instruction: 'Choose a different photo.' });
    result.instructions.push('Choose a different photo.');
    result.status = STATUS.FAILED;
    return result;
  }

  const work = downscaleImage(image, T.workingDim);
  const gray = toGray(work);
  const exp = exposureStats(work);

  // Sharpness on the subject region when we have one (a sharp plant on a
  // blurred background is fine), otherwise on the whole frame.
  let roi;
  if (subject?.found && subject.bbox && (subject.reliability ?? 0) >= 0.5) {
    roi = {
      x0: subject.bbox.x * work.width,
      y0: subject.bbox.y * work.height,
      x1: (subject.bbox.x + subject.bbox.w) * work.width,
      y1: (subject.bbox.y + subject.bbox.h) * work.height,
    };
  }
  let lapVar = laplacianVariance(gray, work.width, work.height, roi);
  if (lapVar == null && roi) lapVar = laplacianVariance(gray, work.width, work.height);

  const realW = originalSize?.width || image.width;
  const realH = originalSize?.height || image.height;
  const minSide = Math.min(realW, realH);

  // blur / light
  result.parameters.blur = evalBlur(lapVar, T);
  result.parameters.brightness = evalBrightness(exp.meanLuma, T);
  result.parameters.overexposure = evalClip(exp.highlightFrac, T.highlightClip, '% pixels clipped to white');
  result.parameters.underexposure = evalClip(exp.shadowFrac, T.shadowClip, '% pixels clipped to black');

  // resolution (+ usable subject detail)
  {
    const r = T.resolution;
    const base = { value: `${realW}x${realH}`, unit: 'px', threshold: r };
    let status = minSide < r.failMinSide ? STATUS.FAILED : minSide < r.warnMinSide ? STATUS.WARNING : STATUS.PASSED;
    let detail;
    if (subject?.found && subject.bbox) {
      const subjMin = Math.min(subject.bbox.w * realW, subject.bbox.h * realH);
      detail = round(subjMin);
      // The plant box comes from a heuristic localiser, so a small plant is advice, never a block.
      if (subjMin < T.subjectDetailPx.warn && status === STATUS.PASSED) status = STATUS.WARNING;
    }
    result.parameters.resolution = P(status, { ...base, subjectDetailPx: detail });
  }

  // subject visibility
  if (!subject) {
    result.parameters.subjectVisibility = P(STATUS.UNABLE, { reason: 'Plant detection was not run.' });
  } else if (!subject.found) {
    // The localiser could not single out a plant. It is a colour heuristic (and cannot separate a
    // plant from similarly coloured greenery), so this is a warning: Plant.id's is_plant check
    // decides after upload. It never blocks by itself.
    result.parameters.subjectVisibility = P(STATUS.WARNING, { value: 0, reliability: subject.reliability ?? 0, reason: subject.reason || 'not-found', critical: false });
  } else if ((subject.reliability ?? 0) < 0.35) {
    result.parameters.subjectVisibility = P(STATUS.WARNING, { value: round(subject.reliability, 2), unit: 'detection reliability (heuristic)' });
  } else {
    result.parameters.subjectVisibility = P(STATUS.PASSED, { value: round(subject.reliability, 2), unit: 'detection reliability (heuristic)', method: subject.method });
  }

  // framing + alignment
  if (!framing) {
    result.parameters.framing = P(STATUS.UNABLE, { reason: 'Framing was not evaluated.' });
    result.parameters.alignment = P(STATUS.UNABLE, { reason: 'Alignment was not evaluated.' });
  } else {
    // Advisory only: the box comes from a heuristic localiser, so a framing problem is a warning
    // with a "retake" suggestion, never a reason to refuse an otherwise usable photo.
    let fStatus;
    switch (framing.state) {
      case 'too_small':
      case 'too_large':
      case 'cropped':
        fStatus = STATUS.WARNING;
        break;
      case 'no_subject':
      case 'unreliable':
        fStatus = STATUS.UNABLE;
        break;
      default:
        fStatus = STATUS.PASSED;
    }
    result.parameters.framing = P(fStatus, {
      value: framing.F != null ? round(framing.F, 1) : null,
      unit: '% of the guide (apparent size, not a distance)',
      threshold: { min: framing.minF, max: framing.maxF },
      state: framing.state,
    });
    const off = framing.alignmentOffset;
    result.parameters.alignment = framing.state === 'no_subject' || framing.state === 'unreliable' || off == null
      ? P(STATUS.UNABLE, { reason: 'No reliable subject to align.' })
      : P(framing.aligned ? STATUS.PASSED : STATUS.WARNING, {
          value: round(off, 2), unit: 'offset from guide centre (guide widths)', threshold: framing.alignTolerance,
        });
  }

  result.parameters.obstruction = P(STATUS.UNABLE, { reason: 'Obstruction detection is not supported.', critical: false });

  result.measurements = {
    width: realW,
    height: realH,
    meanLuma: round(exp.meanLuma, 1),
    highlightFrac: round(exp.highlightFrac, 4),
    shadowFrac: round(exp.shadowFrac, 4),
    blurVariance: lapVar == null ? null : round(lapVar, 1),
    blurRegion: roi ? 'subject' : 'frame',
  };

  collectMessages(result);

  // Overall status. Unavailable measurements are never counted as a pass.
  const statuses = Object.entries(result.parameters);
  const anyFailed = statuses.some(([, p]) => p.status === STATUS.FAILED);
  const criticalUnable = CRITICAL.some((k) => result.parameters[k]?.status === STATUS.UNABLE);
  const anyWarn = statuses.some(([, p]) => p.status === STATUS.WARNING);
  if (anyFailed) result.status = STATUS.FAILED;
  else if (criticalUnable) result.status = STATUS.UNABLE;
  else if (anyWarn) result.status = STATUS.WARNING;
  else result.status = STATUS.PASSED;

  result.analysisAllowed = !anyFailed && !criticalUnable;
  // De-duplicate instructions, most important first.
  result.instructions = [...new Set(result.instructions)];
  return result;
}

const MESSAGES = {
  blur: { reason: 'The image is blurry.', instruction: 'Image is blurry. Hold your camera steady and tap the screen to focus.' },
  'brightness:dark': { reason: 'The image is too dark.', instruction: 'Improve lighting. Move to a brighter spot or turn on a light.' },
  'brightness:bright': { reason: 'The image is too bright.', instruction: 'Too much light. Move out of direct sun or reduce glare.' },
  overexposure: { reason: 'Bright areas are washed out.', instruction: 'Reduce glare or direct sunlight on the leaves.' },
  underexposure: { reason: 'Dark areas lost all detail.', instruction: 'Improve lighting so the leaves are not in deep shadow.' },
  resolution: { reason: 'The image is too small or the plant has too little detail.', instruction: 'Move closer so the leaves are clearly visible.' },
  subjectVisibility: { reason: 'No single plant was found automatically.', instruction: 'No clear plant was found automatically. Make sure one plant is centred, or continue and let the plant identifier check it.' },
  'framing:too_small': { reason: 'The plant appears too small.', instruction: 'Move closer to the plant.' },
  'framing:too_large': { reason: 'The plant is too big for the guide.', instruction: 'Move farther away.' },
  'framing:cropped': { reason: 'Part of the plant is cut off.', instruction: 'Keep the entire plant visible.' },
  alignment: { reason: 'The plant is off-centre.', instruction: 'Center your plant.' },
};

// Captured and uploaded photos are still images: nothing here tells the user to move or hold steady.
const UPLOAD_MESSAGES = {
  blur: { reason: 'The leaf details are too blurry to assess.', instruction: 'The leaf details are too blurry to assess. Upload a sharper photo.' },
  subjectVisibility: { reason: 'No clear plant was detected.', instruction: 'No clear plant was detected. Upload a photo of a single plant.' },
  resolution: { reason: 'The plant has too few pixels to show leaf detail.', instruction: 'The plant or image is too small to assess leaf detail. Upload a closer or higher-resolution photo.' },
  'framing:too_small': { reason: 'The plant is too small in this image.', instruction: 'The plant appears too small in this image. Upload a closer photo.' },
  'framing:too_large': { reason: 'The plant fills more than the frame.', instruction: 'The plant is too large for the frame. Upload a photo taken from farther away.' },
  'framing:cropped': { reason: 'Part of the plant is cut off.', instruction: 'Important parts of the plant are cut off. Upload a wider photo.' },
  alignment: { reason: 'The plant is off-centre.', instruction: 'Upload a photo with the plant nearer the centre.' },
};

function collectMessages(result) {
  for (const [key, p] of Object.entries(result.parameters)) {
    if (p.status !== STATUS.FAILED && p.status !== STATUS.WARNING) continue;
    let mk = key;
    if (key === 'brightness') mk = `brightness:${p.direction || 'dark'}`;
    if (key === 'framing') mk = `framing:${p.state}`;
    const m = UPLOAD_MESSAGES[mk] || MESSAGES[mk];
    if (!m) continue;
    const entry = { parameter: key, reason: m.reason, instruction: m.instruction };
    (p.status === STATUS.FAILED ? result.failures : result.warnings).push(entry);
    result.instructions.push(m.instruction);
  }
}

/** A compact record safe to store with a scan (no pixels). */
export function summarizeQualityForStorage(result) {
  if (!result) return null;
  return {
    algorithmVersion: result.algorithmVersion,
    status: result.status,
    mode: result.mode,
    measurements: result.measurements,
    failed: result.failures.map((f) => f.parameter),
    warned: result.warnings.map((w) => w.parameter),
  };
}

