// ============================================================
// framing.js — PlantAid Rule-Based Adaptive Image Framing Algorithm
//
//   F = max(Wp / Wg, Hp / Hg) x 100
//
//   Wp, Hp = width/height of the detected plant bounding box (pixels)
//   Wg, Hg = width/height of the scanning guide              (pixels)
//
// F is a RELATIVE framing occupancy. It is NOT a physical distance and is
// never displayed as centimetres/metres. (Real distance would need
// D = (W x f) / P with a known-size reference or depth sensing, which
// regular browsers do not provide.)
//
// Decision rules (thresholds per profile/purpose from scanProfiles.js):
//   no subject / unreliable detection      -> reposition
//   F < minF                               -> too small  (move closer)
//   F > maxF                               -> too large  (move farther)
//   subject touches frame edge             -> cropped    (keep whole plant)
//   centre offset > tolerance              -> off centre
//   containment in guide too low           -> adjust
//   otherwise                              -> ok
//
// FeedbackStabilizer then requires several consecutive frames before the
// displayed instruction changes, so the message does not flicker.
// ============================================================

import { framingThresholds, guideRect } from './scanProfiles.js';

export const FRAMING_VERSION = 'framing-1.0.0';

export const FRAMING_CONFIG = {
  minReliability: 0.4, // below this the detection is "unreliable"
  hysteresis: 3, // F points of slack once a frame was already 'ok'
  minContainment: 0.8, // share of the subject box inside the guide
};

export const FEEDBACK_MESSAGES = {
  no_subject: 'No plant detected.',
  unreliable: 'Adjust your camera position.',
  too_small: 'Move closer to the plant.',
  too_large: 'Move farther away.',
  cropped: 'Keep the entire plant visible.',
  off_center: 'Center your plant.',
  adjust: 'Keep the plant inside the guide.',
  dark: 'Improve lighting.',
  bright: 'Too much light. Reduce glare.',
  blurry: 'Image is blurry.',
  unsteady: 'Hold your camera steady.',
  ready: 'Ready to capture.',
  starting: 'Looking for your plant…',
};

function boxIntersectionArea(a, b) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  return Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
}

/**
 * @param {object} args
 * @param {object|null} args.subject   locatePlant() result
 * @param {number} args.frameW  frame width in px
 * @param {number} args.frameH  frame height in px
 * @param {string} [args.profileId]
 * @param {string} [args.purposeId]
 * @param {string} [args.previousState]  last evaluated state (for hysteresis)
 */
export function evaluateFraming({ subject, frameW, frameH, profileId = 'auto', purposeId = 'identify', previousState = null }) {
  const th = framingThresholds(profileId, purposeId);
  const subjectAspect = subject?.found && subject.bbox ? (subject.bbox.w * frameW) / (subject.bbox.h * frameH) : undefined;
  const guide = guideRect(profileId, frameW, frameH, subjectAspect);
  const base = {
    algorithmVersion: FRAMING_VERSION,
    profileId,
    purposeId,
    guide,
    minF: th.minF,
    maxF: th.maxF,
    alignTolerance: th.alignTolerance,
    F: null,
    alignmentOffset: null,
    aligned: false,
    containment: null,
    cropped: false,
  };

  if (!subject || !subject.found || !subject.bbox) return { ...base, state: 'no_subject' };
  if ((subject.reliability ?? 0) < FRAMING_CONFIG.minReliability) {
    return { ...base, state: 'unreliable', reliability: subject.reliability };
  }

  const Wp = subject.bbox.w * frameW;
  const Hp = subject.bbox.h * frameH;
  const Wg = guide.w * frameW;
  const Hg = guide.h * frameH;
  const F = Math.max(Wp / Wg, Hp / Hg) * 100;

  const dx = (subject.bbox.x + subject.bbox.w / 2 - (guide.x + guide.w / 2)) * frameW;
  const dy = (subject.bbox.y + subject.bbox.h / 2 - (guide.y + guide.h / 2)) * frameH;
  const offset = Math.hypot(dx / Wg, dy / Hg);
  const aligned = offset <= th.alignTolerance;

  const inter = boxIntersectionArea(subject.bbox, guide);
  const containment = inter / (subject.bbox.w * subject.bbox.h);

  const edges = subject.touches || {};
  const touching = Boolean(edges.left || edges.right || edges.top || edges.bottom);
  const cropped = touching && th.requireWholePlant;

  // hysteresis: a frame that was already OK stays OK a little longer
  const slack = previousState === 'ok' ? FRAMING_CONFIG.hysteresis : 0;
  const minF = th.minF - slack;
  const maxF = th.maxF + slack;

  let state;
  if (F < minF) state = 'too_small';
  else if (F > maxF) state = 'too_large';
  else if (cropped) state = 'cropped';
  else if (!aligned) state = 'off_center';
  else if (th.requireWholePlant && containment < FRAMING_CONFIG.minContainment) state = 'adjust';
  else state = 'ok';

  return {
    ...base,
    state,
    F,
    alignmentOffset: offset,
    aligned,
    containment,
    cropped,
    offsetPx: { dx, dy },
    reliability: subject.reliability,
    competingSubjects: subject.competingSubjects || 0,
  };
}

/**
 * Pick the single most useful instruction for this frame.
 * @param {object} p
 * @param {object} p.framing   evaluateFraming() result
 * @param {'dark'|'bright'|null} [p.lighting]
 * @param {boolean|null} [p.blurry]    null = not measured this frame
 * @param {boolean|null} [p.unsteady]  null = not measured
 * @returns {string} a key of FEEDBACK_MESSAGES
 */
export function pickFeedbackKey({ framing, lighting = null, blurry = null, unsteady = null }) {
  if (!framing) return 'starting';
  if (framing.state === 'no_subject') return lighting === 'dark' ? 'dark' : 'no_subject';
  if (lighting) return lighting; // 'dark' | 'bright'
  if (framing.state !== 'ok') return framing.state;
  if (blurry) return 'blurry';
  if (unsteady) return 'unsteady';
  return 'ready';
}

/**
 * Consecutive-frame validation so instructions do not flicker.
 *   - a new instruction must persist `changeAfter` frames before it shows
 *   - "ready" must persist `readyAfter` frames
 *   - leaving "ready" needs `leaveReadyAfter` consecutive bad frames
 */
export class FeedbackStabilizer {
  constructor({ changeAfter = 3, readyAfter = 5, leaveReadyAfter = 3 } = {}) {
    this.cfg = { changeAfter, readyAfter, leaveReadyAfter };
    this.reset();
  }

  reset() {
    this.shown = 'starting';
    this.candidate = null;
    this.run = 0;
  }

  /** @returns {{ key:string, message:string, ready:boolean, readyFrames:number }} */
  push(key) {
    if (key === this.candidate) this.run += 1;
    else { this.candidate = key; this.run = 1; }

    if (key !== this.shown) {
      const need = key === 'ready'
        ? this.cfg.readyAfter
        : this.shown === 'ready'
          ? this.cfg.leaveReadyAfter
          : this.cfg.changeAfter;
      if (this.run >= need) this.shown = key;
    }
    return {
      key: this.shown,
      message: FEEDBACK_MESSAGES[this.shown] || '',
      ready: this.shown === 'ready',
      readyFrames: this.shown === 'ready' ? this.run : 0,
    };
  }
}
