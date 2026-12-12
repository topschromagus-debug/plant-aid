// Synthetic test images with KNOWN ground truth, so the CV algorithms can be
// tested without a photo dataset. These prove the maths and the decision
// rules; they are NOT a substitute for evaluation on real plant photos
// (see docs/ALGORITHMS.md, "Evaluation").

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeImage(w, h, fn) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(x, y);
      const i = (y * w + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
  }
  return { data, width: w, height: h };
}

export const solid = (w, h, c) => makeImage(w, h, () => c);

/** Background with mild texture (wall / table), seeded. */
export function texturedBg(w, h, base = [150, 140, 130], amp = 6, seed = 7) {
  const r = rng(seed);
  return makeImage(w, h, () => {
    const n = (r() - 0.5) * 2 * amp;
    return [base[0] + n, base[1] + n, base[2] + n];
  });
}

/**
 * Draw a textured ellipse "plant" onto a copy of `img`.
 * `colorAt(nx, ny)` can return a per-pixel colour (nx,ny in -1..1 inside the ellipse).
 */
export function drawPlant(img, { cx, cy, rx, ry, color = [50, 130, 45], noise = 14, seed = 3, colorAt = null }) {
  const out = { data: new Uint8ClampedArray(img.data), width: img.width, height: img.height };
  const r = rng(seed);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      if (nx * nx + ny * ny > 1) continue;
      const base = colorAt ? colorAt(nx, ny) : color;
      const vein = Math.sin((nx * 9 + ny * 4) * Math.PI) > 0.85 ? -18 : 0;
      const n = (r() - 0.5) * 2 * noise + vein;
      const i = (y * img.width + x) * 4;
      out.data[i] = base[0] + n;
      out.data[i + 1] = base[1] + n;
      out.data[i + 2] = base[2] + n;
    }
  }
  return out;
}

/** Box blur, `passes` times. */
export function blur(img, radius = 2, passes = 2) {
  let cur = img;
  for (let k = 0; k < passes; k++) {
    const out = new Uint8ClampedArray(cur.data.length);
    for (let y = 0; y < cur.height; y++) {
      for (let x = 0; x < cur.width; x++) {
        let r = 0, g = 0, b = 0, c = 0;
        for (let yy = Math.max(0, y - radius); yy <= Math.min(cur.height - 1, y + radius); yy++) {
          for (let xx = Math.max(0, x - radius); xx <= Math.min(cur.width - 1, x + radius); xx++) {
            const i = (yy * cur.width + xx) * 4;
            r += cur.data[i]; g += cur.data[i + 1]; b += cur.data[i + 2]; c++;
          }
        }
        const o = (y * cur.width + x) * 4;
        out[o] = r / c; out[o + 1] = g / c; out[o + 2] = b / c; out[o + 3] = 255;
      }
    }
    cur = { data: out, width: cur.width, height: cur.height };
  }
  return cur;
}

export function scaleBrightness(img, f) {
  const out = new Uint8ClampedArray(img.data);
  for (let i = 0; i < out.length; i += 4) {
    out[i] *= f; out[i + 1] *= f; out[i + 2] *= f;
  }
  return { data: out, width: img.width, height: img.height };
}

export function bboxIou(a, b) {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  return inter / (a.w * a.h + b.w * b.h - inter);
}

export const GREEN = [50, 130, 45];
export const YELLOW = [215, 190, 40];
export const BROWN = [130, 85, 40];

/**
 * A garden: sky, a tree line and grass (all vegetation-coloured, like real
 * outdoor scenes). The target plant is drawn on top with drawPlant().
 */
export function gardenBg(w, h, seed = 11) {
  const r = rng(seed);
  return makeImage(w, h, (x, y) => {
    const fy = y / h;
    const n = (r() - 0.5) * 28;
    const blotch = Math.sin(x * 0.09 + y * 0.05) * 10 + Math.sin(x * 0.021) * 8;
    if (fy < 0.22) return [150, 185, 225];
    if (fy < 0.45) return [40 + n * 0.6, 95 + n + blotch * 0.5, 45 + n * 0.5];
    return [70 + n * 0.8 + blotch, 140 + n + blotch, 55 + n * 0.5];
  });
}
