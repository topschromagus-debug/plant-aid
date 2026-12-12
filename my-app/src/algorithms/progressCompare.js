// ============================================================
// progressCompare.js — PlantAid Progress Comparison Algorithm
//
//   Change = D_current - D_previous        (percentage points)
//
// where D is the stored visible-discoloration coverage of a scan
// (see discoloration.js). A trend is only reported when the two scans are
// actually comparable; otherwise the result says why not, and no trend
// is invented. Plant height, growth percentage and "health scores" are
// deliberately not computed: nothing in a single phone photo measures them.
// ============================================================

export const PROGRESS_VERSION = 'progress-1.0.0';

export const PROGRESS_THRESHOLDS = {
  maxFramingDiff: 20, // framing occupancy points between the two scans
  minResolutionRatio: 0.4, // smaller pixel count / larger pixel count
  maxLumaDiff: 35, // mean luma difference (lighting)
  minGapHours: 6,
  stableBand: 3, // |change| below this (percentage points) is "no clear change"
};

const toDate = (v) => {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v.toDate === 'function') return v.toDate();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const CLOSEUP = (s) => {
  const purpose = s?.framing?.purposeId ?? s?.purposeId;
  const profile = s?.framing?.profileId ?? s?.profileId;
  return purpose === 'closeup' || profile === 'leaf';
};

/**
 * A scan record as stored with `identificationHistory` / `plantScans`:
 * { capturedAt, discoloration:{percent, reliable}, quality:{measurements:{meanLuma,width,height}},
 *   framing:{F, profileId, purposeId} }
 * @returns {{ comparable:boolean, reasons:string[], change:number|null, direction:'improved'|'worsened'|'stable'|null }}
 */
export function compareScans(prev, curr) {
  const T = PROGRESS_THRESHOLDS;
  const reasons = [];
  const num = (s) => (s?.discoloration?.reliable && Number.isFinite(s.discoloration.percent) ? s.discoloration.percent : null);
  const dPrev = num(prev);
  const dCurr = num(curr);

  if (dPrev == null) reasons.push('The earlier photo has no reliable colour measurement.');
  if (dCurr == null) reasons.push('This photo has no reliable colour measurement.');

  if (CLOSEUP(prev) !== CLOSEUP(curr)) reasons.push('One photo is a leaf close-up and the other shows the whole plant.');

  const fp = prev?.framing?.F;
  const fc = curr?.framing?.F;
  if (!Number.isFinite(fp) || !Number.isFinite(fc)) reasons.push('The framing of one photo is unknown.');
  else if (Math.abs(fp - fc) > T.maxFramingDiff) reasons.push('The plant fills the photo very differently in the two scans.');

  const mp = prev?.quality?.measurements;
  const mc = curr?.quality?.measurements;
  if (mp?.width && mc?.width) {
    const a = mp.width * mp.height;
    const b = mc.width * mc.height;
    if (Math.min(a, b) / Math.max(a, b) < T.minResolutionRatio) reasons.push('The photos have very different sizes.');
  } else reasons.push('The size of one photo is unknown.');
  if (Number.isFinite(mp?.meanLuma) && Number.isFinite(mc?.meanLuma)) {
    if (Math.abs(mp.meanLuma - mc.meanLuma) > T.maxLumaDiff) reasons.push('The lighting is very different in the two photos.');
  } else reasons.push('The lighting of one photo is unknown.');

  const tp = toDate(prev?.capturedAt);
  const tc = toDate(curr?.capturedAt);
  if (tp && tc && Math.abs(tc - tp) < T.minGapHours * 3600000) reasons.push('The photos were taken too close together to show a change.');

  if (reasons.length) return { comparable: false, reasons, change: null, direction: null, algorithmVersion: PROGRESS_VERSION };

  const change = Math.round((dCurr - dPrev) * 10) / 10;
  const direction = Math.abs(change) < T.stableBand ? 'stable' : change < 0 ? 'improved' : 'worsened';
  return { comparable: true, reasons: [], change, direction, algorithmVersion: PROGRESS_VERSION };
}

/**
 * Chart series from stored scans (oldest -> newest). Only real, reliable
 * measurements become points; unmeasured scans are listed separately so the
 * UI can say "N photos had no reliable measurement" instead of drawing zeros.
 */
export function buildDiscolorationSeries(scans = []) {
  const sorted = [...scans]
    .map((s) => ({ ...s, _t: toDate(s.capturedAt) }))
    .filter((s) => s._t)
    .sort((a, b) => a._t - b._t);
  const points = [];
  let unmeasured = 0;
  let prevMeasured = null;
  for (const s of sorted) {
    const reliable = s.discoloration?.reliable && Number.isFinite(s.discoloration.percent);
    if (!reliable) { unmeasured++; continue; }
    const cmp = prevMeasured ? compareScans(prevMeasured, s) : null;
    points.push({
      id: s.id ?? null,
      at: s._t,
      percent: s.discoloration.percent,
      comparableToPrevious: cmp ? cmp.comparable : null,
      change: cmp?.comparable ? cmp.change : null,
      direction: cmp?.comparable ? cmp.direction : null,
      limitations: cmp && !cmp.comparable ? cmp.reasons : [],
    });
    prevMeasured = s;
  }
  return { points, unmeasured, total: sorted.length };
}
