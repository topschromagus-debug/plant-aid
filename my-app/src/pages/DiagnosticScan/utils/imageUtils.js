import { convertToJpeg } from './convertToJpeg';

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

/** Returns a user-friendly error string, or null when every file is a usable image. */
export function validateImageFiles(files) {
  const list = Array.isArray(files) ? files : [files];
  if (!list.length || !list[0]) return 'Please choose a photo to scan.';
  for (const f of list) {
    if (!f || !String(f.type || '').startsWith('image/')) {
      return 'That file is not an image. Please choose a JPG, PNG or WEBP photo.';
    }
    if (f.size > MAX_IMAGE_BYTES) {
      return 'That photo is too large. Please choose one under 15 MB.';
    }
  }
  return null;
}

/**
 * Small (≈480px) JPEG data URL of the user's own photo. Unlike a blob: URL it
 * survives a page refresh, and it is small enough to store on a Firestore doc.
 * Returns '' if anything goes wrong — a thumbnail is never worth failing a scan.
 */
export async function makeThumbnailDataUrl(file) {
  try {
    const jpeg = await convertToJpeg(file, 0.7, 480);
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = reject;
      reader.readAsDataURL(jpeg);
    });
  } catch {
    return '';
  }
}
