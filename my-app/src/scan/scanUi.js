// Pure presentation rules for the scanner, kept out of the component so they
// can be tested without a DOM.

/**
 * Visual state of the scanning guide, derived from the REAL validation result.
 *   neutral  waiting for a plant (nothing to judge yet)
 *   warning  the user must reposition (distance, centring, framing)
 *   error    a critical image problem (light, blur) that blocks analysis
 *   success  conditions are suitable for capture
 */
export function guideTone(analysis) {
  const fb = analysis?.feedback;
  if (!fb) return 'neutral';
  if (fb.ready) return 'success';
  const key = fb.key;
  if (key === 'starting' || key === 'no_subject') return 'neutral';
  if (key === 'dark' || key === 'bright' || key === 'blurry') return 'error';
  return 'warning';
}

export const TONE_CLASSES = {
  neutral: 'border-white/80 border-dashed',
  warning: 'border-amber-300 border-dashed',
  error: 'border-red-400',
  success: 'border-emerald-400',
};

export const TONE_PILL = {
  neutral: 'bg-black/70 text-white',
  warning: 'bg-amber-400 text-black',
  error: 'bg-red-600 text-white',
  success: 'bg-emerald-400 text-black',
};

/**
 * An analysis result only applies to the geometry it was computed for. After a
 * resize or mode change the previous box must not be drawn on the new layout.
 */
export function analysisMatches(analysis, { frameW, frameH, profileId }) {
  if (!analysis?.frame) return false;
  return Math.abs(analysis.frame.w - frameW) <= 1 && Math.abs(analysis.frame.h - frameH) <= 1 && analysis.profileId === profileId;
}

/**
 * Whether the capture button may take a photo, from the REAL validation
 * result. A running camera is not a valid plant: capture is allowed only
 * when every live check passes (feedback.ready).
 * @returns {{ enabled:boolean, reason:string|null }}
 */
export function captureGate({ live, feedback, busy = false }) {
  if (busy) return { enabled: false, reason: 'Analysing your photo…' };
  if (!live) return { enabled: false, reason: 'Starting camera…' };
  if (!feedback) return { enabled: false, reason: 'Looking for your plant…' };
  if (feedback.ready) return { enabled: true, reason: null };
  return { enabled: false, reason: feedback.message || 'Adjust your camera position.' };
}

/**
 * A worker/analyzer result may only be used if it was computed in the CURRENT epoch (camera
 * session, profile, purpose and visible aspect) and is recent. Anything else is discarded.
 */
export function isStaleResult({ resultEpoch, currentEpoch, receivedAt = null, now = Date.now(), maxAgeMs = 2000 }) {
  if (resultEpoch !== currentEpoch) return true;
  if (receivedAt != null && now - receivedAt > maxAgeMs) return true;
  return false;
}
