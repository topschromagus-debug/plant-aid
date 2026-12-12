import { SCAN_PROFILES, PROFILE_ORDER, SCAN_PURPOSES, PURPOSE_ORDER, ANGLE_GUIDES } from '../algorithms/scanProfiles';

// ── icons ─────────────────────────────────────────────────
// Each plant-shape icon draws that profile's actual guide proportions
// (dashed frame) with a plant mark inside, so the icon shows what the guide
// will look like instead of being decoration.

const BOX = 26;

function guideDims(p) {
  const aspect = p.fillViewport ? 1 : p.aspectLandscape && p.aspect > 1 ? p.aspect : p.aspect;
  const s = Math.min(1, p.scale + 0.05);
  let w;
  let h;
  if (aspect >= 1) { w = BOX * s; h = w / aspect; } else { h = BOX * s; w = h * aspect; }
  return { w, h };
}

export function ShapeIcon({ id, className = 'h-8 w-8' }) {
  const p = SCAN_PROFILES[id];
  const { w, h } = guideDims(p);
  const x = (32 - w) / 2;
  const y = (32 - h) / 2;
  const cx = 16;
  const cy = 16;
  const k = Math.min(w, h) / 20; // size of the plant mark relative to the frame
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x={x} y={y} width={w} height={h} rx="3" strokeDasharray={id === 'auto' ? '3 2.5' : undefined} opacity="0.85" />
      {id === 'leaf' && <path d={`M${cx - 5 * k} ${cy + 5 * k} C${cx - 5 * k} ${cy - 6 * k} ${cx + 3 * k} ${cy - 7 * k} ${cx + 6 * k} ${cy - 6 * k} C${cx + 6 * k} ${cy + 2 * k} ${cx + 1 * k} ${cy + 6 * k} ${cx - 5 * k} ${cy + 5 * k}Z M${cx - 5 * k} ${cy + 5 * k} L${cx + 2 * k} ${cy - 2 * k}`} />}
      {id === 'trailing' && <path d={`M${cx} ${cy - 7 * k} C${cx + 5 * k} ${cy - 3 * k} ${cx - 5 * k} ${cy} ${cx} ${cy + 3 * k} C${cx + 4 * k} ${cy + 5 * k} ${cx - 1 * k} ${cy + 7 * k} ${cx} ${cy + 8 * k}`} />}
      {id === 'auto' && <path d={`M${cx - 4 * k} ${cy + 5 * k} V${cy - 1 * k} M${cx - 4 * k} ${cy - 1 * k} C${cx - 4 * k} ${cy - 6 * k} ${cx + 3 * k} ${cy - 6 * k} ${cx + 4 * k} ${cy - 2 * k} M${cx} ${cy + 5 * k} V${cy}`} />}
      {id !== 'leaf' && id !== 'trailing' && id !== 'auto' && (
        <>
          <path d={`M${cx} ${cy + 6 * k} V${cy - 1 * k}`} />
          <path d={`M${cx} ${cy + 1 * k} C${cx - 6 * k} ${cy + 1 * k} ${cx - 6 * k} ${cy - 5 * k} ${cx} ${cy - 5 * k}`} />
          <path d={`M${cx} ${cy - 1 * k} C${cx + 6 * k} ${cy - 1 * k} ${cx + 6 * k} ${cy - 7 * k} ${cx} ${cy - 7 * k}`} />
        </>
      )}
    </svg>
  );
}

const active = 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500';
const idle = 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700';

export function SectionTitle({ children, id }) {
  return <h3 id={id} className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{children}</h3>;
}

/** What are you scanning for? (the PURPOSE, independent of the plant shape) */
export function PurposePicker({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Scan purpose" className="grid grid-cols-2 gap-2">
      {PURPOSE_ORDER.map((id) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold leading-tight transition ${value === id ? active : idle}`}
        >
          {SCAN_PURPOSES[id].label}
        </button>
      ))}
    </div>
  );
}

/** What does the plant look like? (changes the guide shape AND the validation limits) */
export function ShapePicker({ value, onChange, cols = 4 }) {
  return (
    <div role="radiogroup" aria-label="Plant shape" className={`grid gap-2 ${cols === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
      {PROFILE_ORDER.map((id) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center text-[10px] font-semibold leading-tight transition ${value === id ? active : idle}`}
        >
          <ShapeIcon id={id} />
          <span>{SCAN_PROFILES[id].label}</span>
        </button>
      ))}
    </div>
  );
}

const VIEW_LABELS = { auto: 'Automatic', fit: 'Fit to screen', fill: 'Fill screen' };

/** Camera viewing preference: Automatic / Fit / Fill, plus the Fullscreen toggle. */
export function ViewModePicker({ mode, onMode, immersive, onToggleImmersive }) {
  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label="Camera view" className="grid grid-cols-3 gap-2">
        {Object.keys(VIEW_LABELS).map((id) => (
          <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => onMode(id)}
            className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-xs font-semibold transition ${mode === id ? active : idle}`}>
            {VIEW_LABELS[id]}
          </button>
        ))}
      </div>
      <button type="button" aria-pressed={immersive} onClick={onToggleImmersive}
        className={`min-h-[40px] w-full rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${immersive ? active : idle}`}>
        {immersive ? 'Exit fullscreen' : 'Fullscreen'}
      </button>
    </div>
  );
}

export function AnglePicker({ value, onChange, text }) {
  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label="Camera angle" className="flex flex-wrap gap-1.5">
        {ANGLE_GUIDES.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={value === a.id} onClick={() => onChange(a.id)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${value === a.id ? active : idle}`}>
            {a.label}
          </button>
        ))}
      </div>
      {text && <p className="text-xs text-zinc-600 dark:text-zinc-300">{text}</p>}
    </div>
  );
}
