// One live-camera analysis step: locate the plant, evaluate framing, assess
// quality, and turn it into a single stabilised instruction.
//
// Pure (no DOM): runs inside the Web Worker, and also on the main thread as a
// fallback when Workers are unavailable. All thresholds live in src/algorithms.

import { locatePlant } from '../algorithms/plantLocalizer.js';
import { evaluateFraming, pickFeedbackKey, FeedbackStabilizer } from '../algorithms/framing.js';
import { assessImageQuality, motionThumb, frameMotion, STATUS } from '../algorithms/imageQuality.js';
import { guideRect } from '../algorithms/scanProfiles.js';

const SMOOTH = 0.6; // weight of the newest box (exponential smoothing)
const MIN_TRACK_IOU = 0.25; // below this the box jumped: treat it as a new target, do not blend
const LOST_AFTER = 2; // consecutive frames without a plant before the track and readiness are dropped

function iou(a, b) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const uni = a.w * a.h + b.w * b.h - inter;
  return uni > 0 ? inter / uni : 0;
}

export function createFrameAnalyzer() {
  const stabilizer = new FeedbackStabilizer();
  let prevThumb = null;
  let prevState = null;
  let track = null; // { bbox, centroid } of the plant followed across frames
  let misses = 0;

  return {
    reset() {
      stabilizer.reset();
      prevThumb = null;
      prevState = null;
      track = null;
      misses = 0;
    },

    /**
     * @param {{image:{data:Uint8ClampedArray,width:number,height:number}, frameW:number, frameH:number, profileId:string, purposeId:string}} a
     */
    analyze({ image, frameW, frameH, profileId, purposeId }) {
      // The previous target centre biases the choice, so tracking does not jump to background greenery.
      const located = locatePlant(image, { maxDim: 128, prior: track ? track.centroid : undefined });
      // Only vegetation-coloured subjects count as a plant in the live view. A blob found by
      // contrast alone (a mug, a hand, a phone) is NOT a validated plant: it is reported as
      // 'No plant detected' and capture stays disabled. (Plant.id still decides after capture.)
      const unconfirmed = located.found && located.method === 'saliency';
      let subject = unconfirmed ? { ...located, found: false, bbox: null } : located;

      // Temporal validation: smooth the box between frames; drop the track after repeated misses.
      if (subject.found && subject.bbox) {
        misses = 0;
        if (track && iou(track.bbox, subject.bbox) >= MIN_TRACK_IOU) {
          const a = SMOOTH;
          const o = track.bbox;
          const n = subject.bbox;
          subject = { ...subject, bbox: { x: a * n.x + (1 - a) * o.x, y: a * n.y + (1 - a) * o.y, w: a * n.w + (1 - a) * o.w, h: a * n.h + (1 - a) * o.h } };
        }
        track = { bbox: subject.bbox, centroid: subject.centroid };
      } else {
        misses += 1;
        if (misses >= LOST_AFTER) track = null;
      }
      const framing = evaluateFraming({ subject, frameW, frameH, profileId, purposeId, previousState: prevState });
      prevState = framing.state;

      const thumb = motionThumb(image);
      const motion = frameMotion(prevThumb, thumb);
      prevThumb = thumb;

      const quality = assessImageQuality({
        image,
        originalSize: { width: frameW, height: frameH },
        mode: 'live',
        subject,
        framing,
        motion,
      });

      const p = quality.parameters;
      const badLight = p.brightness?.status === STATUS.FAILED || p.underexposure?.status === STATUS.FAILED || p.overexposure?.status === STATUS.FAILED;
      const lighting = badLight ? ((quality.measurements.meanLuma ?? 128) < 128 ? 'dark' : 'bright') : null;
      const blurry = p.blur?.status === STATUS.FAILED;
      const unsteady = p.stability?.status === STATUS.FAILED || p.stability?.status === STATUS.WARNING;

      const rawKey = pickFeedbackKey({ framing, lighting, blurry, unsteady });
      // "ready" additionally requires that the analysis would be allowed.
      // Name the real reason when a measurement other than framing blocks capture.
      const key = rawKey === 'ready' && !quality.analysisAllowed
        ? (p.resolution?.status === STATUS.FAILED ? 'detail' : 'adjust')
        : rawKey;
      let feedback = stabilizer.push(key);
      if (!subject.found && misses >= LOST_AFTER && feedback.key !== key) {
        // The plant is gone: clear the old instruction and capture readiness immediately.
        stabilizer.force(key);
        feedback = stabilizer.push(key);
      }

      return {
        frame: { w: frameW, h: frameH },
        profileId,
        feedback,
        framing: { state: framing.state, F: framing.F, minF: framing.minF, maxF: framing.maxF, aligned: framing.aligned },
        // Raw measurements for the developer diagnostics panel (never shown to ordinary users).
        diag: {
          analysis: { w: image.width, h: image.height },
          frame: { w: frameW, h: frameH },
          rawBbox: located.bbox || null,
          bbox: subject.found ? subject.bbox : null,
          method: located.method,
          reliability: located.reliability ?? 0,
          rejectedReason: located.reason || (unconfirmed ? 'unconfirmed-contrast-only' : null),
          maskFraction: located.maskFraction ?? null,
          fill: located.fill ?? null,
          touches: located.touches || null,
          competingSubjects: located.competingSubjects || 0,
          widthOccupancy: framing.widthOccupancy ?? null,
          heightOccupancy: framing.heightOccupancy ?? null,
          F: framing.F,
          subjectCenter: framing.subjectCenter || null,
          guideCenter: framing.guideCenter || null,
          appliedMin: framing.appliedMin ?? framing.minF,
          appliedMax: framing.appliedMax ?? framing.maxF,
          alignmentOffset: framing.alignmentOffset,
          containment: framing.containment,
          rule: framing.rule || null,
          feedbackKey: feedback.key,
          rawKey,
          misses,
          tracked: Boolean(track),
        },
        subject: subject.found
          ? { found: true, bbox: subject.bbox, reliability: subject.reliability, method: subject.method, areaFraction: subject.areaFraction }
          : { found: false, unconfirmed },
        guide: guideRect(profileId, frameW, frameH, subject.found ? subject.bbox.w * frameW / Math.max(1, subject.bbox.h * frameH) : undefined),
        qualityStatus: quality.status,
        analysisAllowed: quality.analysisAllowed,
        instructions: quality.instructions.slice(0, 2),
        measurements: quality.measurements,
      };
    },
  };
}
