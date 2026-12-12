import { MdErrorOutline, MdCheckCircle, MdWarningAmber, MdHelpOutline } from 'react-icons/md';

const LABELS = {
  blur: 'Sharpness',
  brightness: 'Brightness',
  overexposure: 'Bright areas',
  underexposure: 'Dark areas',
  resolution: 'Resolution',
  subjectVisibility: 'Plant visible',
  framing: 'Framing',
  alignment: 'Alignment',
  obstruction: 'Obstruction',
};

const ICON = {
  passed: <MdCheckCircle className="text-emerald-600" aria-label="passed" />,
  warning: <MdWarningAmber className="text-amber-600" aria-label="warning" />,
  failed: <MdErrorOutline className="text-red-600" aria-label="failed" />,
  unable: <MdHelpOutline className="text-zinc-400" aria-label="could not be checked" />,
};

/**
 * Explains, in plain language, why a photo was not analysed and what to do.
 * `error` is a ScanQualityError (from src/scan/stillAnalysis.js).
 */
export default function QualityReport({ error, onRetake, onUpload, onDismiss, photoUrl = null }) {
  if (!error) return null;
  const params = Object.entries(error.quality?.parameters ?? {});
  const instructions = [...new Set(error.instructions ?? [])];
  const multi = (error.analyses?.length ?? 1) > 1;

  return (
    <div role="alert" className="w-full max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100">
      {photoUrl && <img src={photoUrl} alt="The photo you took" className="mb-3 max-h-48 w-auto rounded-xl border border-amber-200 object-contain" />}
      <p className="font-bold">This photo can’t be analysed yet.</p>
      <p className="mt-0.5 text-xs opacity-80">No analysis was sent, so nothing was used from your scan limit.{multi ? ' (One of your photos did not pass.)' : ''}</p>

      {error.reasons?.length > 0 && (
        <ul className="mt-2 list-disc space-y-0.5 pl-5">
          {[...new Set(error.reasons)].map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      {instructions.length > 0 && (
        <p className="mt-2 font-semibold">Try this: {instructions.join(' ')}</p>
      )}

      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-semibold underline">Quality check details</summary>
        <ul className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
          {params.map(([key, p]) => (
            <li key={key} className="flex items-center gap-1.5">
              {ICON[p.status] ?? ICON.unable}
              <span className="font-medium">{LABELS[key] ?? key}</span>
              <span className="opacity-70">— {p.status === 'unable' ? 'could not be checked' : p.status}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[10px] opacity-60">Check version {error.quality?.algorithmVersion}</p>
      </details>

      <div className="mt-3 flex gap-2">
        {onRetake && <button onClick={onRetake} className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white">Retake photo</button>}
        {onUpload && <button onClick={onUpload} className="rounded-xl border border-amber-600 px-4 py-2 text-xs font-bold text-amber-800 dark:text-amber-100">Upload another image</button>}
        {onDismiss && <button onClick={onDismiss} className="rounded-xl px-3 py-2 text-xs font-semibold underline">Dismiss</button>}
      </div>
    </div>
  );
}
