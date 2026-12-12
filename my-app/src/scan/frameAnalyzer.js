// One live-camera analysis step: locate the plant, evaluate framing, assess
// quality, and turn it into a single stabilised instruction.
//
// Pure (no DOM): runs inside the Web Worker, and also on the main thread as a
// fallback when Workers are unavailable. All thresholds live in src/algorithms.

import { locatePlant } from '../algorithms/plantLocalizer.js';
import { evaluateFraming, pickFeedbackKey, FeedbackStabilizer } from '../algorithms/framing.js';
import { assessImageQuality, motionThumb, frameMotion, STATUS } from '../algorithms/imageQuality.js';
import { guideRect } from '../algorithms/scanProfiles.js';

export function createFrameAnalyzer() {
  const stabilizer = new FeedbackStabilizer();
  let prevThumb = null;
  let prevState = null;

  return {
    reset() {
      stabilizer.reset();
      prevThumb = null;
      prevState = null;
    },

    /**
     * @param {{image:{data:Uint8ClampedArray,width:number,height:number}, frameW:number, frameH:number, profileId:string, purposeId:string}} a
     */
    analyze({ image, frameW, frameH, profileId, purposeId }) {
      const located = locatePlant(image, { maxDim: 128 });
      // Only vegetation-coloured subjects count as a plant in the live view. A blob found by
      // contrast alone (a mug, a hand, a phone) is NOT a validated plant: it is reported as
      // 'No plant detected' and capture stays disabled. (Plant.id still decides after capture.)
      const unconfirmed = located.found && located.method === 'saliency';
      const subject = unconfirmed ? { ...located, found: false, bbox: null } : located;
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
      const key = rawKey === 'ready' && !quality.analysisAllowed ? 'adjust' : rawKey;
      const feedback = stabilizer.push(key);

      return {
        frame: { w: frameW, h: frameH },
        profileId,
        feedback,
        framing: { state: framing.state, F: framing.F, minF: framing.minF, maxF: framing.maxF, aligned: framing.aligned },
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
