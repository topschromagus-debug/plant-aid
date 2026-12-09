import { convertToJpeg } from './convertToJpeg';

// Phones can produce 48–108 MP photos; we downscale before upload, so this only
// guards against absurd inputs.
export const MAX_IMAGE_BYTES = 40 * 1024 * 1024;
/**
 * Accept ANY file the user picks or captures. Browsers report unreliable MIME
 * types (empty for HEIC and some Android gallery files), so we no longer reject by
 * type or extension: the image decoder is the real test, and a file it cannot read
 * produces a clear "could not read that photo" message instead of being dropped.
 */
export function isImageFile(file) {
  return !!file && typeof file === 'object' && 'size' in file;
}

/** Normalise a File, File[], FileList or array into a clean File[]. */
export function toFileArray(input) {
  if (!input) return [];
  if (Array.isArray(input)) return input.filter(Boolean);
  if (typeof FileList !== 'undefined' && input instanceof FileList) return Array.from(input);
  return [input]; // a single File (Array.from(File) would wrongly return [])
}

export function acceptImageFiles(input) {
  const list = toFileArray(input);
  const files = list.filter(isImageFile);
  return { files, rejected: list.length - files.length };
}

/** Returns a user-friendly error string, or null when the files can be processed. */
export function validateImageFiles(input) {
  const list = toFileArray(input);
  if (!list.length) return 'Please choose a photo to scan.';
  for (const f of list) {
    if (f.size === 0) return 'That photo is empty. Please take or choose it again.';
    if (f.size > MAX_IMAGE_BYTES) return 'That photo is too large. Please choose a smaller one.';
  }
  return null;
}

const THUMB_MAX_BYTES = 350 * 1024; // keeps the Firestore doc far below its 1 MiB limit

/**
 * Persistent JPEG data URL (≤640px) of the user's own photo. Unlike a blob: URL it
 * survives refresh/logout and is the same on every device. Quality steps down
 * until it fits THUMB_MAX_BYTES. Returns '' on failure — callers fall back to
 * the reference image rather than failing the scan.
 */
export async function makeThumbnailDataUrl(file) {
  try {
    for (const [dim, q] of [[640, 0.78], [512, 0.65], [400, 0.55]]) {
      const jpeg = await convertToJpeg(file, q, dim);
      if (jpeg.size <= THUMB_MAX_BYTES || dim === 400) {
        return await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = reject;
          reader.readAsDataURL(jpeg);
        });
      }
    }
    return '';
  } catch {
    return '';
  }
}

// One object URL per File. Calling URL.createObjectURL inside render created a new
// (never revoked) URL on every render — noticeable memory growth with 9 big photos.
const thumbCache = new WeakMap();
export function thumbUrl(file) {
  if (!thumbCache.has(file)) thumbCache.set(file, URL.createObjectURL(file));
  return thumbCache.get(file);
}
