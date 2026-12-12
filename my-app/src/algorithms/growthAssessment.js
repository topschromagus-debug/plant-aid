// ============================================================
// growthAssessment.js — PlantAid Growth-Stage Assessment Algorithm
//
// Decides whether a NEW scan observation is strong enough to change the
// plant's recorded growth stage. The observation itself (what the plant
// looks like) comes from the vision model; the decision to accept it is
// PlantAid's own rule set below.
//
// Principles
//   * Elapsed days alone never change a stage.
//   * Flowering/budding need visible flowers or buds; fruiting needs
//     visible fruit. No evidence => no stage.
//   * Uncertain / low-quality observations keep the last supported stage
//     and ask for a follow-up scan.
//   * Stages are non-linear: Flowering <-> Mature can alternate
//     (seasonal bloom); going back to an earlier stage needs stronger,
//     repeated evidence.
//   * Every assessment is recorded (stageLogs) with the date and evidence.
//
// The app keeps its existing four display stages (Early Growth,
// Vegetative Growth, Flowering, Mature). The finer observed stage
// (seedling, budding, fruiting, dormant, ...) is stored alongside.
// ============================================================

export const GROWTH_RULES_VERSION = 'growth-1.0.0';

export const OBSERVED_STAGES = ['seedling', 'vegetative', 'established', 'budding', 'flowering', 'fruiting', 'dormant'];

export const APP_STAGES = ['Early Growth', 'Vegetative Growth', 'Flowering', 'Mature'];

export const APP_STAGE_FOR = {
  seedling: 'Early Growth',
  vegetative: 'Vegetative Growth',
  budding: 'Flowering',
  flowering: 'Flowering',
  established: 'Mature',
  fruiting: 'Mature',
  dormant: 'Mature',
};

const LEGACY = { 'Fruit Formation': 'Mature', 'Mature Fruiting': 'Mature' };

export const GROWTH_THRESHOLDS = {
  minConfidence: 0.6, // below this the observation is "uncertain"
  forwardConfidence: 0.75,
  forwardSingleShot: 0.9, // one observation alone is enough above this
  backwardConfidence: 0.85, // and it must be confirmed twice
  followUpUncertainDays: 14,
  followUpRetakeDays: 3,
  followUpPendingDays: 7,
  followUpRoutineDays: 30,
};

const index = (appStage) => APP_STAGES.indexOf(LEGACY[appStage] ?? appStage);
const lateral = (a, b) => ['Flowering', 'Mature'].includes(a) && ['Flowering', 'Mature'].includes(b);

/**
 * @param {object} p
 * @param {{ stage?:string, observedStage?:string }} p.current   the plant's recorded stage
 * @param {Array<{ observedStage:string, confidence:number }>} [p.history]  previous accepted/pending observations, NEWEST first
 * @param {object|null} p.observation  { stage, confidence, evidence:string[], visibleFlowers, visibleFruit }
 * @param {{ status?:string }|null} [p.quality]  image-quality result of the scan
 * @param {Date} [p.now]
 */
export function assessGrowthStage({ current = {}, history = [], observation, quality = null, now = new Date() }) {
  const T = GROWTH_THRESHOLDS;
  const currentStage = APP_STAGES.includes(LEGACY[current.stage] ?? current.stage) ? (LEGACY[current.stage] ?? current.stage) : 'Early Growth';
  const retain = (reason, followUpInDays, extra = {}) => ({
    algorithmVersion: GROWTH_RULES_VERSION,
    stage: currentStage,
    observedStage: current.observedStage ?? null,
    changed: false,
    retained: true,
    reason,
    assessedAt: now,
    confidence: observation?.confidence ?? null,
    needsFollowUp: true,
    followUpInDays,
    ...extra,
  });

  if (!observation || !observation.stage || observation.stage === 'unclear' || !OBSERVED_STAGES.includes(observation.stage)) {
    return retain('The growth stage could not be judged from this photo, so the last confirmed stage was kept.', T.followUpUncertainDays);
  }
  if (quality && (quality.status === 'failed' || quality.status === 'unable')) {
    return retain('The photo quality was too low to judge the growth stage. Take another photo in better light.', T.followUpRetakeDays);
  }
  const confidence = Number(observation.confidence);
  if (!Number.isFinite(confidence) || confidence < T.minConfidence) {
    return retain('The growth stage is uncertain in this photo, so the last confirmed stage was kept.', T.followUpUncertainDays);
  }
  const evidence = (observation.evidence || []).map((e) => String(e).trim()).filter(Boolean);
  if (!evidence.length) {
    return retain('No visible evidence was given for a growth stage, so the last confirmed stage was kept.', T.followUpUncertainDays);
  }
  if ((observation.stage === 'flowering' || observation.stage === 'budding') && observation.visibleFlowers !== true) {
    return retain('Flowers or buds were not clearly visible, so flowering was not recorded.', T.followUpPendingDays);
  }
  if (observation.stage === 'fruiting' && observation.visibleFruit !== true) {
    return retain('Fruit was not clearly visible, so fruiting was not recorded.', T.followUpPendingDays);
  }

  const target = APP_STAGE_FOR[observation.stage];
  const from = index(currentStage);
  const to = index(target);
  const ok = (reason, extra = {}) => ({
    algorithmVersion: GROWTH_RULES_VERSION,
    stage: target,
    observedStage: observation.stage,
    changed: target !== currentStage,
    retained: false,
    reason,
    evidence,
    assessedAt: now,
    confidence,
    needsFollowUp: false,
    followUpInDays: T.followUpRoutineDays,
    ...extra,
  });

  // same stage: just confirm it
  if (target === currentStage) {
    return ok('Your latest photo agrees with the recorded stage.', { changed: false });
  }

  // The first photo of a plant has no earlier assessment: the stored 'Early Growth'
  // is only a placeholder, not an observation. A clear first reading sets the baseline.
  if (!current.observedStage && history.length === 0 && confidence >= T.forwardConfidence) {
    return ok(`First assessment: your photo shows ${describe(observation.stage)}: ${evidence.slice(0, 2).join('; ')}.`);
  }

  const previous = history[0];
  const confirmedBefore = Boolean(previous && APP_STAGE_FOR[previous.observedStage] === target && previous.confidence >= T.minConfidence);

  if (to > from || lateral(currentStage, target)) {
    if (confidence >= T.forwardSingleShot || (confidence >= T.forwardConfidence && confirmedBefore)) {
      return ok(`Your photo shows ${describe(observation.stage)}: ${evidence.slice(0, 2).join('; ')}.`);
    }
    return retain('A new growth stage may be starting. PlantAid will confirm it with your next photo.', T.followUpPendingDays, {
      pending: { observedStage: observation.stage, confidence },
    });
  }

  // earlier stage than recorded (unusual): strong, repeated evidence only
  if (confidence >= T.backwardConfidence && confirmedBefore) {
    return ok(`Two photos in a row show ${describe(observation.stage)}: ${evidence.slice(0, 2).join('; ')}.`);
  }
  return retain('This photo looks like an earlier stage, but one photo is not enough to move the stage back. The last confirmed stage was kept.', T.followUpPendingDays, {
    pending: { observedStage: observation.stage, confidence },
  });
}

function describe(observedStage) {
  return ({
    seedling: 'a seedling or very young plant',
    vegetative: 'leafy growth',
    established: 'an established, mature plant',
    budding: 'flower buds',
    flowering: 'open flowers',
    fruiting: 'fruit',
    dormant: 'a dormant plant',
  })[observedStage] || observedStage;
}

/** Plain-language date string for "last assessed". */
export function followUpDue(lastAssessedAt, followUpInDays, now = new Date()) {
  if (!lastAssessedAt) return true;
  const last = lastAssessedAt instanceof Date ? lastAssessedAt : new Date(lastAssessedAt);
  return now - last >= (followUpInDays ?? GROWTH_THRESHOLDS.followUpRoutineDays) * 86400000;
}
