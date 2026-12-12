import { useMemo, useState } from 'react';
import { MdVisibility, MdVisibilityOff, MdZoomIn, MdZoomOutMap } from 'react-icons/md';

const SEVERITY_STYLE = {
  severe: { box: 'border-red-500', chip: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200' },
  moderate: { box: 'border-orange-500', chip: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200' },
  mild: { box: 'border-amber-400', chip: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200' },
  default: { box: 'border-sky-400', chip: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200' },
};
const styleFor = (sev) => SEVERITY_STYLE[sev] ?? SEVERITY_STYLE.default;

/**
 * The scanned photo with the health issues drawn on it.
 * Boxes come only from validated model output (src/algorithms/healthAssessment.js);
 * an issue without a location is listed but never given an invented box.
 *
 * @param {{ images: string[], issues: object[] }} props
 */
export default function AnnotatedImage({ images = [], issues = [] }) {
  const [imageIndex, setImageIndex] = useState(0);
  const [show, setShow] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [zoom, setZoom] = useState(false);

  const selected = issues.find((i) => i.id === selectedId) ?? null;
  const located = useMemo(() => issues.filter((i) => i.bbox && i.imageIndex === imageIndex), [issues, imageIndex]);

  if (!images.length || issues.length === 0) return null;

  // Close-up: scale so the box fills most of the view, centred on it.
  let zoomStyle;
  if (zoom && selected?.bbox && selected.imageIndex === imageIndex) {
    const { x, y, w, h } = selected.bbox;
    const scale = Math.min(4, 0.8 / Math.max(w, h));
    const cx = (x + w / 2) * 100;
    const cy = (y + h / 2) * 100;
    zoomStyle = { transform: `scale(${scale})`, transformOrigin: `${cx}% ${cy}%`, transition: 'transform 250ms ease' };
  } else {
    zoomStyle = { transform: 'scale(1)', transition: 'transform 250ms ease' };
  }

  return (
    <section aria-label="Photo with highlighted problems" className="w-full max-w-3xl rounded-3xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-black dark:text-white">Where the problems are</h3>
        <button onClick={() => setShow((v) => !v)} aria-pressed={show} className="flex items-center gap-1 rounded-full border border-zinc-300 px-3 py-1 text-xs font-semibold dark:border-zinc-600 dark:text-zinc-200">
          {show ? <MdVisibilityOff /> : <MdVisibility />} {show ? 'Hide marks' : 'Show marks'}
        </button>
      </div>

      {images.length > 1 && (
        <div className="mb-2 flex gap-1.5" role="tablist" aria-label="Photos">
          {images.map((_, i) => (
            <button key={i} role="tab" aria-selected={i === imageIndex} onClick={() => { setImageIndex(i); setZoom(false); }}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${i === imageIndex ? 'bg-[#1b6b51] text-white' : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'}`}>
              Photo {i + 1}
            </button>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-800">
        <div className="relative mx-auto w-fit max-w-full" style={zoomStyle}>
          <img src={images[imageIndex]} alt="Your scanned plant" className="block h-auto max-h-[70dvh] max-w-full" />
          {show && (
            <div className="absolute inset-0">
              {located.map((i) => (
                <button
                  key={i.id}
                  onClick={() => setSelectedId(i.id === selectedId ? null : i.id)}
                  aria-label={`${i.name}${i.severity ? `, ${i.severity}` : ''}`}
                  className={`absolute rounded-md border-2 ${styleFor(i.severity).box} ${i.id === selectedId ? 'bg-white/25 ring-2 ring-white' : 'bg-transparent'}`}
                  style={{ left: `${i.bbox.x * 100}%`, top: `${i.bbox.y * 100}%`, width: `${i.bbox.w * 100}%`, height: `${i.bbox.h * 100}%` }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <ul className="mt-3 space-y-2">
        {issues.map((i) => (
          <li key={i.id}>
            <button onClick={() => { setSelectedId(i.id === selectedId ? null : i.id); setZoom(false); setImageIndex(i.imageIndex); }}
              className={`w-full rounded-xl border p-3 text-left text-sm ${i.id === selectedId ? 'border-[#1b6b51] bg-emerald-50 dark:bg-emerald-950/30' : 'border-zinc-200 dark:border-zinc-700'}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-black dark:text-white">{i.name}</span>
                {i.severity && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${styleFor(i.severity).chip}`}>{i.severity}</span>}
                {!i.bbox && <span className="text-[10px] text-zinc-500">location not marked</span>}
                {i.corroborated === true && <span className="text-[10px] text-emerald-700 dark:text-emerald-300">colour check agrees</span>}
                {i.corroborated === false && <span className="text-[10px] text-zinc-500">colour check did not confirm</span>}
              </div>
              {i.id === selectedId && (
                <div className="mt-2 space-y-1 text-xs text-zinc-700 dark:text-zinc-300">
                  {i.symptoms.length > 0 && <p><b>What it looks like:</b> {i.symptoms.join('; ')}</p>}
                  {i.causes.length > 0 && <p><b>Possible causes:</b> {i.causes.join('; ')}</p>}
                  <p className="text-[10px] text-zinc-500">AI suggestion based on the photo. It may be wrong. Check the plant yourself.</p>
                </div>
              )}
            </button>
            {i.id === selectedId && i.bbox && (
              <button onClick={() => setZoom((z) => !z)} className="mt-1 flex items-center gap-1 rounded-full bg-[#1b6b51] px-3 py-1 text-xs font-bold text-white">
                {zoom ? <MdZoomOutMap /> : <MdZoomIn />} {zoom ? 'Show whole photo' : 'Close-up of this area'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The measured colour result. Always labelled as a measurement, never as disease severity. */
export function DiscolorationCard({ discoloration }) {
  if (!discoloration) return null;
  return (
    <section className="w-full max-w-3xl rounded-3xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-700 dark:bg-zinc-900">
      <h3 className="text-sm font-bold text-black dark:text-white">Leaf colour measurement</h3>
      {discoloration.reliable && Number.isFinite(discoloration.percent) ? (
        <>
          <p className="mt-1 text-2xl font-bold text-black dark:text-white">{discoloration.percent}% <span className="text-sm font-medium text-zinc-500">of the visible leaf area is discolored</span></p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">Measured from yellow, brown and dark areas on the leaves. This is only a colour measurement. It is not a diagnosis and not a disease severity.</p>
        </>
      ) : (
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">Not measured. {discoloration.reason || 'The photo was not reliable enough for a colour measurement.'}</p>
      )}
    </section>
  );
}
