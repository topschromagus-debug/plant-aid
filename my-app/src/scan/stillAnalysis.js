// Quality / framing / discoloration analysis for a still image (an upload or a
// captured frame). Uploads and live captures go through the SAME pipeline.

import { locatePlant } from '../algorithms/plantLocalizer.js';
import { evaluateFraming } from '../algorithms/framing.js';
import { assessImageQuality, summarizeQualityForStorage } from '../algorithms/imageQuality.js';
import { measureDiscoloration } from '../algorithms/discoloration.js';

const WORK_DIM = 480;

/** Decode a File/Blob to a downscaled ImageData-like object, honouring EXIF orientation. */
export async function decodeToImageData(blob, maxDim = WORK_DIM) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    bitmap = null;
  }
  let width;
  let height;
  let source;
  let revoke = null;
  if (bitmap) {
    width = bitmap.width;
    height = bitmap.height;
    source = bitmap;
  } else {
    const url = URL.createObjectURL(blob);
    revoke = url;
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('This file could not be read as an image.'));
      i.src = url;
    });
    width = img.naturalWidth;
    height = img.naturalHeight;
    source = img;
  }
  try {
    if (!width || !height) throw new Error('This file could not be read as an image.');
    const scale = Math.min(1, maxDim / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    return { image: { data, width: w, height: h }, originalSize: { width, height } };
  } finally {
    bitmap?.close?.();
    if (revoke) URL.revokeObjectURL(revoke);
  }
}

/**
 * Analyse one image.
 * @param {Blob} blob
 * @param {{mode?:'upload'|'capture', profileId?:string, purposeId?:string}} [opts]
 */
export async function analyzeStill(blob, { mode = 'upload', profileId = 'auto', purposeId = 'identify' } = {}) {
  const { image, originalSize } = await decodeToImageData(blob);
  const subject = locatePlant(image, { maxDim: 128 });
  const framing = evaluateFraming({ subject, frameW: originalSize.width, frameH: originalSize.height, profileId, purposeId });
  const quality = assessImageQuality({ image, originalSize, mode, subject, framing });
  const discoloration = measureDiscoloration(image, {
    roi: subject.found ? subject.bbox : undefined,
    quality,
  });
  return { quality, subject, framing, discoloration, originalSize, profileId, purposeId, mode, summary: summarizeQualityForStorage(quality) };
}

export class ScanQualityError extends Error {
  /** @param {object[]} analyses  one analyzeStill() result per rejected image */
  constructor(analyses) {
    const first = analyses.find((a) => !a.quality.analysisAllowed) || analyses[0];
    const reasons = first.quality.failures.map((f) => f.reason);
    super(reasons[0] || 'This photo is not suitable for analysis.');
    this.name = 'ScanQualityError';
    this.analyses = analyses;
    this.quality = first.quality;
    this.reasons = reasons;
    this.instructions = first.quality.instructions;
  }
}

/**
 * Validate every image before ANY paid/AI API call is made.
 * Returns the analyses on success; throws ScanQualityError when an image is rejected.
 */
export async function validateImages(files, opts = {}) {
  const analyses = [];
  for (const f of files) analyses.push(await analyzeStill(f, opts));
  const blocked = analyses.filter((a) => !a.quality.analysisAllowed);
  if (blocked.length) throw new ScanQualityError(analyses);
  return analyses;
}
