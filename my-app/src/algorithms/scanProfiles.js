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

export const SCAN_CONFIG_VERSION = 'profiles-2.0.0';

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
 *   distance        RECOMMENDED camera distance {min,max} in cm and a display label. This is a
 *                   usability guideline, NOT a measurement: the app cannot know the real distance,
 *                   and these values have not been validated on devices yet (docs/ALGORITHMS.md).
 *   checklist       short, static instructions shown with the guide
 *   lighting        recommended lighting
 *   visibleParts    what should be visible in the photo
 *   quality         post-capture validation overrides for this profile (see imageQuality.js)
 */
export const SCAN_PROFILES = {
  auto: {
    id: 'auto',
    label: 'Automatic',
    hint: 'A general guide for any plant. Pick a shape for a tighter guide.',
    positioning: 'Keep the plant you want checked inside the guide. Pick a plant shape for a closer fit.',
    distance: { min: null, max: null, label: 'Depends on plant size' },
    checklist: ['Keep the plant you want checked clearly visible.', 'Include the leaves; avoid cutting off important parts.', 'Hold the phone steady when you tap the shutter.'],
    lighting: 'Bright, even light. Avoid harsh direct sun.',
    visibleParts: 'The plant and its leaves',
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
    distance: { min: 20, max: 40, label: '20-40 cm' },
    checklist: ['Position the plant inside the square guide.', 'Keep the leaves clearly visible.', 'Capture in good light.'],
    lighting: 'Bright, even light.',
    visibleParts: 'The whole plant and its leaves',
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
    distance: { min: 30, max: 60, label: '30-60 cm' },
    checklist: ['Fit the whole plant inside the guide.', 'Leave enough foliage detail to see the leaves.', 'Keep the camera level.'],
    lighting: 'Bright, even light.',
    visibleParts: 'The whole plant and pot',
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
    distance: { min: 50, max: 100, label: '50-100 cm' },
    checklist: ['Use the tall guide: keep the top and the base inside it.', 'Hold the phone upright and level.', 'Capture in good light.'],
    lighting: 'Bright, even light.',
    visibleParts: 'The top, the stem and the base',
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
    distance: { min: 50, max: 100, label: '50-100 cm' },
    checklist: ['Keep the relevant foliage inside the wide guide.', 'Avoid cutting off important plant regions.', 'Landscape orientation often fits better.'],
    lighting: 'Bright, even light.',
    visibleParts: 'The full spread of foliage',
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
    distance: { min: 30, max: 80, label: '30-80 cm' },
    checklist: ['Frame the main stem and a representative section of foliage.', 'The vine may leave the frame.', 'Capture in good light.'],
    lighting: 'Bright, even light.',
    visibleParts: 'The stem and representative foliage',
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
    distance: { min: 80, max: 200, label: '80-200 cm' },
    checklist: ['Photograph the whole plant where practical.', 'Otherwise take several photos of different sections.', 'Keep each section sharp.'],
    lighting: 'Bright, even light.',
    visibleParts: 'The whole plant, or each section in turn',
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
    distance: { min: 10, max: 25, label: '10-25 cm' },
    checklist: ['Focus on the affected leaf.', 'Make discoloration or damage clearly visible.', 'Avoid blur and glare.'],
    lighting: 'Bright, soft light. Avoid glare on the leaf.',
    visibleParts: 'One leaf, including the affected area',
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

/** Recommended-distance text for the UI. Always worded as a recommendation, never a measurement. */
export function recommendedDistanceLabel(profileId) {
  const d = getProfile(profileId).distance;
  return d && d.min != null ? `Recommended distance: ${d.label}` : 'Recommended distance: depends on plant size';
}
