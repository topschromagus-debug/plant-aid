// Photos of the user's plants.
//
// Firebase Storage is not used by this app (it was removed), so a scan photo
// is kept as a compressed JPEG in its own Firestore document (`plantPhotos`),
// the same approach the Journal already uses. Documents stay small (about
// 80-250 KB; the rules cap one photo at 700 KB) and plant documents only hold
// a tiny thumbnail, never the full photo.
//
// Trade-off (documented): Firestore is not made for large media. If photo
// volume grows, move these to Firebase Storage / object storage.

import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/firebase';

export const PHOTO_MAX_DIM = 900;
export const THUMB_MAX_DIM = 160;
const MAX_DATAURL_CHARS = 640_000; // well under the 700 000 rule cap

function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This file could not be read as an image.')); };
    img.src = url;
  });
}

function encode(img, maxDim, quality) {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), width: w, height: h };
}

/** Compress a photo to a JPEG data URL that fits in one Firestore document. */
export async function compressPhoto(blob) {
  const img = await loadImage(blob);
  let quality = 0.78;
  let dim = PHOTO_MAX_DIM;
  let out = encode(img, dim, quality);
  while (out.dataUrl.length > MAX_DATAURL_CHARS && (quality > 0.45 || dim > 480)) {
    if (quality > 0.45) quality -= 0.1; else dim = Math.round(dim * 0.8);
    out = encode(img, dim, quality);
  }
  if (out.dataUrl.length > MAX_DATAURL_CHARS) throw new Error('The photo is too large to save.');
  const thumb = encode(img, THUMB_MAX_DIM, 0.7);
  return { ...out, thumb: thumb.dataUrl };
}

/**
 * Save one photo. Idempotent: the id is derived from the scan, so saving the
 * same scan twice never creates a second copy.
 * @returns {Promise<{photoId:string, thumb:string, width:number, height:number}>}
 */
export async function savePlantPhoto({ userId, userPlantId, scanId, index = 0, file }) {
  const photoId = `ph_${scanId}_${index}`;
  const ref = doc(db, 'plantPhotos', photoId);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    const d = existing.data();
    return { photoId, thumb: d.thumb || '', width: d.width, height: d.height };
  }
  const { dataUrl, thumb, width, height } = await compressPhoto(file);
  await setDoc(ref, { userId, userPlantId, scanId, dataUrl, thumb, width, height, createdAt: serverTimestamp() });
  return { photoId, thumb, width, height };
}
