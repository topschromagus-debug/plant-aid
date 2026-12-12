import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../../firebase/firebase';
import { buildDiscolorationSeries } from '../../../algorithms/progressCompare';


/** identificationHistory doc -> the record shape progressCompare expects. */
const toScanRecord = (d) => ({
  id: d.id,
  capturedAt: d.scannedAt,
  discoloration: d.discoloration,
  quality: { measurements: d.imageQuality?.measurements },
  framing: { F: d.scanContext?.framing?.F, profileId: d.scanContext?.profileId, purposeId: d.scanContext?.purposeId },
});

/**
 * Real progress from this plant's stored scans: measured leaf discoloration
 * over time. Only reliable measurements become points, and a change between
 * two photos is shown only when the photos are comparable (similar framing,
 * resolution and lighting). Nothing is estimated or filled in.
 */
export default function ScanProgress({ userId, userPlantId }) {
  const [scans, setScans] = useState(null); // null = loading
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // Equality filters only (no composite index needed); sorted below.
        const snap = await getDocs(query(collection(db, 'identificationHistory'), where('userId', '==', userId), where('userPlantId', '==', userPlantId)));
        if (alive) setScans(snap.docs.map((d) => toScanRecord({ id: d.id, ...d.data() })));
      } catch {
        if (alive) { setError(true); setScans([]); }
      }
    })();
    return () => { alive = false; };
  }, [userId, userPlantId]);

  const series = useMemo(() => buildDiscolorationSeries(scans ?? []), [scans]);

  if (scans === null) return <p className="text-sm text-zinc-500">Loading scan progress…</p>;

  const { points, unmeasured, total } = series;
  const W = 320;
  const H = 140;
  const pad = { l: 34, r: 10, t: 10, b: 22 };
  const maxY = Math.max(10, Math.ceil(Math.max(0, ...points.map((p) => p.percent)) / 5) * 5);
  const t0 = points[0]?.at?.getTime() ?? 0;
  const t1 = points[points.length - 1]?.at?.getTime() ?? 1;
  const x = (t) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : ((t - t0) / Math.max(1, t1 - t0)) * (W - pad.l - pad.r));
  const y = (v) => pad.t + (1 - v / maxY) * (H - pad.t - pad.b);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.at.getTime()).toFixed(1)},${y(p.percent).toFixed(1)}`).join(' ');

  return (
    <section className="mb-6 rounded-2xl border border-[#c8c5ca]/60 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900" aria-label="Scan progress">
      <h3 className="text-sm font-bold text-[#1a1b22] dark:text-white">Leaf colour over time</h3>
      <p className="mt-0.5 text-xs text-[#47464a] dark:text-zinc-400">Share of visible leaf area that looks yellow, brown or dark in each scan. It is a colour measurement, not a diagnosis. Lower is better.</p>

      {total === 0 && <p className="mt-3 text-sm text-zinc-500">No scans for this plant yet. Take a follow-up photo to start tracking.</p>}
      {total > 0 && points.length === 0 && <p className="mt-3 text-sm text-zinc-500">{total} photo{total === 1 ? '' : 's'} so far, but none could be measured reliably (for example because of lighting or too little leaf in view).</p>}

      {points.length > 0 && (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Discoloration by scan date, ${points.length} measurements`} className="mt-3 w-full">
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={pad.l} x2={W - pad.r} y1={y(maxY * f)} y2={y(maxY * f)} stroke="currentColor" strokeOpacity="0.12" />
                <text x={pad.l - 4} y={y(maxY * f) + 3} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.6">{Math.round(maxY * f)}%</text>
              </g>
            ))}
            {points.length > 1 && <path d={path} fill="none" stroke="#1b6b51" strokeWidth="2" />}
            {points.map((p) => (
              <circle key={p.id ?? p.at.toISOString()} cx={x(p.at.getTime())} cy={y(p.percent)} r="4" fill={p.comparableToPrevious === false ? '#9ca3af' : '#1b6b51'} stroke="white" strokeWidth="1.5">
                <title>{`${p.at.toLocaleDateString()}: ${p.percent}%`}</title>
              </circle>
            ))}
            <text x={pad.l} y={H - 6} fontSize="9" fill="currentColor" opacity="0.6">{points[0].at.toLocaleDateString()}</text>
            {points.length > 1 && <text x={W - pad.r} y={H - 6} fontSize="9" textAnchor="end" fill="currentColor" opacity="0.6">{points[points.length - 1].at.toLocaleDateString()}</text>}
          </svg>
          <p className="text-[10px] text-zinc-500">Grey dots: the photo was taken differently from the one before (distance, light or size), so no change is claimed.</p>

          <ul className="mt-2 space-y-1 text-xs text-[#1a1b22] dark:text-zinc-200">
            {points.slice(1).map((p) => (
              <li key={`c-${p.id ?? p.at.toISOString()}`}>
                <b>{p.at.toLocaleDateString()}:</b>{' '}
                {p.comparableToPrevious
                  ? (p.direction === 'stable' ? 'about the same as the previous photo.' : `${p.direction === 'improved' ? 'less' : 'more'} discoloration than the previous photo (${p.change > 0 ? '+' : ''}${p.change} points).`)
                  : `not compared. ${p.limitations[0] ?? 'The photos are not similar enough.'}`}
              </li>
            ))}
          </ul>
          {unmeasured > 0 && <p className="mt-2 text-[10px] text-zinc-500">{unmeasured} other photo{unmeasured === 1 ? ' was' : 's were'} not measured reliably and {unmeasured === 1 ? 'is' : 'are'} not shown.</p>}
        </>
      )}
      {error && <p className="mt-2 text-xs text-red-600">Some scan history could not be loaded.</p>}
    </section>
  );
}
