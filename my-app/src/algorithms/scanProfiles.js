// ============================================================
// scanProfiles.js
// Scanning configurations (NOT botanical classes): how the scanning guide
// is shaped for a plant of a given shape/size, and which framing thresholds
// apply for a given scanning purpose.
//
// All thresholds are PROVISIONAL starting points (see docs/ALGORITHMS.md).
// They live here, in one place, so they can be calibrated without touching
// the algorithms.
// ============================================================

export const SCAN_CONFIG_VERSION = 'profiles-1.0.0';

/**
 * Per-profile guide + validation configuration (all PROVISIONAL, see docs/ALGORITHMS.md).
 *
 *   aspect          guide width / height in PIXELS (correct in portrait and landscape)
 *   aspectLandscape optional: aspect to use when the viewport is landscape
 *   fillViewport    guide follows the viewport aspect (uses most of the visible camera area)
 *   scale           fraction of the largest guide of that aspect that fits the visible area
 *   minFrac/maxFrac every guide side is kept within this share of the visible area, so
 *                   it never becomes tiny or leaves the camera view
 *   framing         minF / maxF: required subject occupancy of the guide (see framing.js)
 *   alignFactor     multiplies the purpose's alignment tolerance (profile-specific tolerance)
 *   requireWhole    false: touching the frame edge is not a "cropped" failure
 *   positioning     the recommended positioning instruction shown to the user
 */
export const SCAN_PROFILES = {
  auto: {
    id: 'auto',
    label: 'Automatic',
    hint: 'The guide follows the shape of your plant.',
    positioning: 'Keep the whole plant in view. The guide adapts to its shape.',
    aspect: 0.85,
    scale: 0.86,
    adaptive: true,
    alignFactor: 1,
    multiImage: false,
    framing: { minF: 55, maxF: 85 },
  },
  small: {
    id: 'small',
    label: 'Small plant',
    hint: 'Compact plants and seedlings. Fill most of the guide.',
    positioning: 'Hold the camera close and let the plant fill the square guide.',
    aspect: 1,
    scale: 0.7,
    alignFactor: 0.9,
    multiImage: false,
    framing: { minF: 55, maxF: 85 },
  },
  medium: {
    id: 'medium',
    label: 'Medium plant',
    hint: 'Most potted plants. Keep the whole plant inside the guide.',
    positioning: 'Stand about an arm and a half away so the whole pot and plant fit.',
    aspect: 0.9,
    scale: 0.86,
    alignFactor: 1,
    multiImage: false,
    framing: { minF: 55, maxF: 85 },
  },
  tall: {
    id: 'tall',
    label: 'Tall plant',
    hint: 'Upright plants. Stand back so the top and the pot both fit.',
    positioning: 'Step back and keep the camera level so the top and the pot are both inside.',
    aspect: 0.5,
    scale: 0.92,
    alignFactor: 1,
    multiImage: false,
    framing: { minF: 55, maxF: 88 },
  },
  wide: {
    id: 'wide',
    label: 'Wide / bushy',
    hint: 'Spreading plants. Turn your phone sideways if it helps.',
    positioning: 'Include the full spread of the plant. Landscape orientation works best.',
    aspect: 1.6,
    scale: 0.9,
    alignFactor: 1.25,
    multiImage: false,
    framing: { minF: 55, maxF: 88 },
  },
  trailing: {
    id: 'trailing',
    label: 'Trailing / climbing',
    hint: 'Vines and hanging plants. Include the main stem and a long section.',
    positioning: 'Frame the main stem and as much of the vine as fits. It may leave the frame.',
    aspect: 0.6,
    aspectLandscape: 1.7, // elongated along the long side of the screen
    scale: 0.92,
    alignFactor: 1.3,
    requireWhole: false,
    multiImage: false,
    framing: { minF: 50, maxF: 88 },
  },
  large: {
    id: 'large',
    label: 'Large plant',
    hint: 'Too big for one photo. Take several photos of different sections.',
    positioning: 'Use the whole view. Take a photo of each section as shown.',
    aspect: 0.8,
    fillViewport: true,
    scale: 0.95,
    alignFactor: 1.5,
    requireWhole: false,
    multiImage: true,
    framing: { minF: 40, maxF: 90 },
  },
  leaf: {
    id: 'leaf',
    label: 'Leaf close-up',
    hint: 'One leaf or a small cluster. Fill the guide and hold steady.',
    positioning: 'Hold the phone a hand away from one leaf and fill the guide.',
    aspect: 1,
    scale: 0.85,
    alignFactor: 1.1,
    requireWhole: false,
    multiImage: false,
    framing: { minF: 60, maxF: 95 },
  },
};

export const GUIDE_LIMITS = { minFrac: 0.3, maxFrac: 0.96 };

export const PROFILE_ORDER = ['auto', 'small', 'medium', 'tall', 'wide', 'trailing', 'large', 'leaf'];

export const SCAN_PURPOSES = {
  identify: {
    id: 'identify',
    label: 'Identify plant',
    description: 'Whole plant identification',
    defaultProfile: 'auto',
    framingDelta: { minF: 0, maxF: 0 },
    requireWholePlant: true,
    alignTolerance: 0.2,
  },
  health: {
    id: 'health',
    label: 'Check health',
    description: 'Plant health assessment',
    defaultProfile: 'auto',
    framingDelta: { minF: 0, maxF: 0 },
    requireWholePlant: true,
    alignTolerance: 0.2,
  },
  closeup: {
    id: 'closeup',
    label: 'Close-up inspection',
    description: 'Close-up leaf or disease inspection',
    defaultProfile: 'leaf',
    framingDelta: { minF: 0, maxF: 0 },
    requireWholePlant: false,
    alignTolerance: 0.25,
  },
  followup: {
    id: 'followup',
    label: 'Follow-up scan',
    description: 'Progress scan of a plant you already saved',
    defaultProfile: 'auto',
    framingDelta: { minF: 0, maxF: 0 },
    requireWholePlant: true,
    // Stricter so that photos taken over time stay comparable.
    alignTolerance: 0.15,
  },
};

export const PURPOSE_ORDER = ['identify', 'health', 'closeup', 'followup'];

export function getProfile(id) {
  return SCAN_PROFILES[id] || SCAN_PROFILES.auto;
}

export function getPurpose(id) {
  return SCAN_PURPOSES[id] || SCAN_PURPOSES.identify;
}

/**
 * The framing thresholds that apply for a profile + purpose.
 * @returns {{ minF: number, maxF: number, alignTolerance: number, requireWholePlant: boolean }}
 */
export function framingThresholds(profileId, purposeId) {
  const p = getProfile(profileId);
  const u = getPurpose(purposeId);
  return {
    minF: p.framing.minF + (u.framingDelta?.minF || 0),
    maxF: p.framing.maxF + (u.framingDelta?.maxF || 0),
    alignTolerance: u.alignTolerance * (p.alignFactor ?? 1),
    requireWholePlant: u.requireWholePlant && p.requireWhole !== false,
  };
}

/**
 * Scanning guide rectangle, normalised to the frame (0..1), centred.
 * Works for any frame orientation because the guide aspect is defined in
 * pixels, not as a fraction of the frame.
 *
 * @param {string} profileId
 * @param {number} frameW  frame width in px
 * @param {number} frameH  frame height in px
 * @param {number} [subjectAspect]  detected subject w/h in px (used by 'auto')
 * @returns {{ x:number, y:number, w:number, h:number }}  normalised
 */
export function guideRect(profileId, frameW, frameH, subjectAspect) {
  const p = getProfile(profileId);
  const lo = p.minFrac ?? GUIDE_LIMITS.minFrac;
  const hi = p.maxFrac ?? GUIDE_LIMITS.maxFrac;
  let aspect = p.aspect;
  if (p.fillViewport) aspect = frameW / frameH;
  else if (p.aspectLandscape && frameW > frameH) aspect = p.aspectLandscape;
  if (p.adaptive && Number.isFinite(subjectAspect)) {
    aspect = Math.min(1.8, Math.max(0.45, subjectAspect));
  }
  // Largest rect of this pixel-aspect that fits in the visible area.
  let wPx = frameW;
  let hPx = wPx / aspect;
  if (hPx > frameH) {
    hPx = frameH;
    wPx = hPx * aspect;
  }
  wPx *= p.scale;
  hPx *= p.scale;
  // Never tiny, never outside the camera view.
  const w = Math.min(hi, Math.max(lo, wPx / frameW));
  const h = Math.min(hi, Math.max(lo, hPx / frameH));
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

/** For large plants: the partial-inspection photo sequence. */
export const LARGE_PLANT_STEPS = [
  { id: 'whole', label: 'Whole plant from a distance', hint: 'Step back as far as needed. This shows the overall shape.' },
  { id: 'upper', label: 'Upper leaves', hint: 'Frame the top section of the plant.' },
  { id: 'middle', label: 'Middle section', hint: 'Frame the middle leaves and stems.' },
  { id: 'lower', label: 'Lower leaves and base', hint: 'Frame the lower leaves, stem base and soil.' },
];

// ── Camera angle guides (visual instructions) ────────────────

/**
 * `deviceBeta` is the phone tilt from DeviceOrientationEvent:
 *   ~90° = phone held upright (camera looks horizontally)
 *   ~0°  = phone lying flat (camera looks straight down)
 * This is the DEVICE angle, not the angle to the plant surface, and it is
 * only used as a hint when the sensor is available.
 */
export const ANGLE_GUIDES = [
  { id: 'front', label: 'Front view', text: 'Hold the phone upright, level with the middle of the plant.', deviceBeta: [70, 110] },
  { id: 'top', label: 'Top view', text: 'Hold the phone above the plant, camera pointing down.', deviceBeta: [0, 25] },
  { id: 'leaf', label: 'Leaf surface', text: 'Hold the phone about a hand away from one leaf, parallel to it.', deviceBeta: null },
  { id: 'underside', label: 'Leaf underside', text: 'Gently lift a leaf and photograph the underside. Look for tiny insects or eggs.', deviceBeta: null },
  { id: 'stem', label: 'Stem', text: 'Photograph the stem from the base up to the first leaves.', deviceBeta: null },
];

/**
 * @returns {{ available:boolean, ok:boolean|null, message:string }}
 * available=false means "no sensor / no expectation": never claim an angle.
 */
export function devicePitchGuidance(angleId, beta) {
  const guide = ANGLE_GUIDES.find((a) => a.id === angleId);
  if (!guide || !guide.deviceBeta || !Number.isFinite(beta)) {
    return { available: false, ok: null, message: '' };
  }
  const [lo, hi] = guide.deviceBeta;
  const b = Math.abs(beta);
  if (b >= lo && b <= hi) return { available: true, ok: true, message: 'Phone tilt looks right.' };
  const msg = b < lo
    ? (angleId === 'front' ? 'Tilt the top of the phone away from you (hold it more upright).' : 'Lower the phone angle to look more straight down.')
    : (angleId === 'top' ? 'Tilt the phone flatter so the camera points down.' : 'Tilt the top of the phone toward the plant.');
  return { available: true, ok: false, message: msg };
}
