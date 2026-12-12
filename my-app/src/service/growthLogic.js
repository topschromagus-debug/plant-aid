// ============================================================
// growthLogic.js
// Growth-stage constants shared by the Growth pages.
//
// The stage is NOT advanced here any more. It used to move forward
// from days-in-garden, completed tasks and journal keywords, which is
// not evidence about the plant. Stage changes now come only from what a
// scan photo visibly shows (src/algorithms/growthAssessment.js, applied
// by src/service/growthAuto.js). The user can still change the stage
// by hand on the Growth page.
// ============================================================

import { toDate } from './careLogic.js';

export const STAGE_ORDER = ['Early Growth', 'Vegetative Growth', 'Flowering', 'Mature'];
const LEGACY = { 'Fruit Formation': 'Mature', 'Mature Fruiting': 'Mature' };


export function stageIndex(stage) {
  const key = LEGACY[stage] ?? stage;
  const i = STAGE_ORDER.indexOf(key);
  return i === -1 ? 0 : i;
}

export function daysSince(ts, now = new Date()) {
  const d = toDate(ts);
  if (!d || Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((now - d) / 86400000));
}
