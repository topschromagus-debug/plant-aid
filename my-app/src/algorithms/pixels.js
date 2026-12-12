// ============================================================
// pixels.js
// Dependency-free pixel helpers shared by the PlantAid computer-vision
// algorithms (image quality, plant localisation, discoloration).
//
// "Image" everywhere in src/algorithms means an ImageData-like object:
//   { data: Uint8ClampedArray (RGBA), width, height }
// so the same code runs in the browser, in a Web Worker and in Node tests.
// ============================================================

export function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

/** RGB (0-255) -> { h: 0..360, s: 0..1, v: 0..1 } */
export function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

/** Rec. 601 luma, 0..255 */
export function luma(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function isValidImage(img) {
  return Boolean(
    img &&
      Number.isInteger(img.width) &&
      Number.isInteger(img.height) &&
      img.width > 0 &&
      img.height > 0 &&
      img.data &&
      img.data.length >= img.width * img.height * 4,
  );
}

/**
 * Box-average downscale so the longest side is at most `maxDim`.
 * Returns the same object when no scaling is needed.
 */
export function downscaleImage(img, maxDim) {
  const longest = Math.max(img.width, img.height);
  if (longest <= maxDim) return img;
  const scale = maxDim / longest;
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const out = new Uint8ClampedArray(w * h * 4);
  const sx = img.width / w;
  const sy = img.height / h;
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * sy);
    const y1 = Math.max(y0 + 1, Math.min(img.height, Math.floor((y + 1) * sy)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * sx);
      const x1 = Math.max(x0 + 1, Math.min(img.width, Math.floor((x + 1) * sx)));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let yy = y0; yy < y1; yy++) {
        let i = (yy * img.width + x0) * 4;
        for (let xx = x0; xx < x1; xx++, i += 4) {
          r += img.data[i];
          g += img.data[i + 1];
          b += img.data[i + 2];
          n++;
        }
      }
      const o = (y * w + x) * 4;
      out[o] = r / n;
      out[o + 1] = g / n;
      out[o + 2] = b / n;
      out[o + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}

/** Grayscale (luma) plane as Float32Array, length width*height */
export function toGray(img) {
  const n = img.width * img.height;
  const gray = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    gray[p] = luma(img.data[i], img.data[i + 1], img.data[i + 2]);
  }
  return gray;
}

// ── Morphology on binary masks (Uint8Array of 0/1) ───────────

/** Square-structuring-element dilation, separable. */
export function dilate(mask, w, h, r = 1) {
  if (r <= 0) return mask.slice();
  const tmp = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let hit = 0;
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w - 1, x + r);
      for (let xx = x0; xx <= x1; xx++) {
        if (mask[y * w + xx]) { hit = 1; break; }
      }
      tmp[y * w + x] = hit;
    }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h - 1, y + r);
    for (let x = 0; x < w; x++) {
      let hit = 0;
      for (let yy = y0; yy <= y1; yy++) {
        if (tmp[yy * w + x]) { hit = 1; break; }
      }
      out[y * w + x] = hit;
    }
  }
  return out;
}

/** Erosion = complement of dilation of the complement (border counts as 0). */
export function erode(mask, w, h, r = 1) {
  if (r <= 0) return mask.slice();
  const inv = new Uint8Array(w * h);
  for (let i = 0; i < inv.length; i++) inv[i] = mask[i] ? 0 : 1;
  const grown = dilate(inv, w, h, r);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const nearEdge = x < r || y < r || x >= w - r || y >= h - r;
      out[i] = mask[i] && !grown[i] && !nearEdge ? 1 : 0;
    }
  }
  return out;
}

/** Morphological opening (removes speckle noise). */
export function open(mask, w, h, r = 1) {
  return dilate(erode(mask, w, h, r), w, h, r);
}

/** Morphological closing (fills tiny gaps). */
export function close(mask, w, h, r = 1) {
  return erode(dilate(mask, w, h, r), w, h, r);
}

/**
 * 4-connected component labelling.
 * @returns {{ labels: Int32Array, components: Array<{id,area,minX,minY,maxX,maxY,cx,cy}> }}
 */
export function connectedComponents(mask, w, h) {
  const labels = new Int32Array(w * h);
  const components = [];
  const stack = [];
  let next = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue;
    next += 1;
    let area = 0;
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let sx = 0;
    let sy = 0;
    stack.push(start);
    labels[start] = next;
    while (stack.length) {
      const p = stack.pop();
      const x = p % w;
      const y = (p - x) / w;
      area++;
      sx += x;
      sy += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && mask[p - 1] && !labels[p - 1]) { labels[p - 1] = next; stack.push(p - 1); }
      if (x < w - 1 && mask[p + 1] && !labels[p + 1]) { labels[p + 1] = next; stack.push(p + 1); }
      if (y > 0 && mask[p - w] && !labels[p - w]) { labels[p - w] = next; stack.push(p - w); }
      if (y < h - 1 && mask[p + w] && !labels[p + w]) { labels[p + w] = next; stack.push(p + w); }
    }
    components.push({ id: next, area, minX, minY, maxX, maxY, cx: sx / area, cy: sy / area });
  }
  return { labels, components };
}

/** Intersection-over-union of two {x,y,w,h} boxes (same units). */
export function iou(a, b) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a.w * a.h + b.w * b.h - inter;
  return union <= 0 ? 0 : inter / union;
}
