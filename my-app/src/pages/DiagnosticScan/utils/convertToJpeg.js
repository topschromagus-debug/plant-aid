// Decode any browser-readable image (JPEG/PNG/WebP, HEIC on Safari) and re-encode
// it as a JPEG that Plant.id / Gemini accept. Fixes vs. the old version:
//  - EXIF orientation is applied explicitly (createImageBitmap 'from-image')
//  - the temporary object URL is always revoked (it leaked one per photo)
//  - a 0x0 / null result is a clear error instead of an empty upload
//  - decode failures throw a real Error (the old code rejected with a DOM Event,
//    so the UI could not show any message)
export class ImageDecodeError extends Error {
  constructor(message = 'We could not read that photo. Try taking it again or choose a JPG/PNG.') {
    super(message);
    this.name = 'ImageDecodeError';
  }
}

async function decode(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return { source: await createImageBitmap(file, { imageOrientation: 'from-image' }), close: (s) => s.close?.() };
    } catch {
      // fall through to <img> decoding (older Safari, unusual formats)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { source: img, close: () => {} };
  } catch {
    throw new ImageDecodeError();
  } finally {
    URL.revokeObjectURL(url); // safe: pixels are already decoded
  }
}

export async function convertToJpeg(file, quality = 0.8, maxDimension = 1024) {
  const { source, close } = await decode(file);
  try {
    let width = source.width || source.naturalWidth;
    let height = source.height || source.naturalHeight;
    if (!width || !height) throw new ImageDecodeError();

    if (width > maxDimension || height > maxDimension) {
      const scale = maxDimension / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // PNG/WebP transparency would turn black in JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    canvas.width = canvas.height = 0; // release the pixel buffer promptly (mobile memory)
    if (!blob || blob.size === 0) throw new ImageDecodeError('Processing the photo failed. Please try again.');

    return new File([blob], (file.name || 'photo').replace(/\.[^/.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } finally {
    close(source);
  }
}
