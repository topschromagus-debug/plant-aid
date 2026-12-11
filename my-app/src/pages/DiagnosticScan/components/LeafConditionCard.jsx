import { useState } from 'react';
import { MdCheckCircle, MdWarningAmber, MdErrorOutline, MdExpandMore, MdExpandLess } from 'react-icons/md';
import { getProblemAdvice, URGENT_STEPS } from '../../../service/plantProblems';

const TONES = {
  green:  { box: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-800', Icon: MdCheckCircle },
  amber:  { box: 'bg-amber-50 border-amber-200',     text: 'text-amber-800',   Icon: MdWarningAmber },
  orange: { box: 'bg-orange-50 border-orange-200',   text: 'text-orange-800',  Icon: MdWarningAmber },
  red:    { box: 'bg-red-50 border-red-200',         text: 'text-red-800',     Icon: MdErrorOutline },
};

/**
 * Leaf & plant condition seen in the photo (AI visual check), with the
 * matching tips for each problem found.
 *  compact = one-line summary (Identification tab / Quick Scan)
 */
export default function LeafConditionCard({ condition, plant, compact = false, onSeeDetails }) {
  const [open, setOpen] = useState(null);
  if (!condition?.checked) return null;
  const tone = TONES[condition.tone] ?? TONES.amber;
  const { Icon } = tone;
  const advices = condition.problemIds.map((id) => getProblemAdvice(id, plant || {})).filter(Boolean);

  if (compact) {
    return (
      <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${tone.box}`}>
        <Icon className={`mt-0.5 text-xl flex-shrink-0 ${tone.text}`} />
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-bold ${tone.text}`}>How your plant looks: {condition.label}</p>
          <p className={`text-xs ${tone.text} opacity-80`}>
            {advices.length ? advices.map((a) => a.title).join(' · ') : (condition.summary || 'The leaves and stem look fine.')}
          </p>
        </div>
        {onSeeDetails && advices.length > 0 && (
          <button onClick={onSeeDetails} className={`text-xs font-bold underline flex-shrink-0 ${tone.text}`}>What to do</button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className={`rounded-2xl border p-4 ${tone.box}`}>
        <div className="flex items-center gap-2">
          <Icon className={`text-2xl ${tone.text}`} />
          <p className={`text-base font-bold ${tone.text}`}>How your plant looks: {condition.label}</p>
        </div>
        {condition.summary && <p className={`mt-1 text-sm ${tone.text}`}>{condition.summary}</p>}
        {condition.observations.length > 0 && (
          <ul className={`mt-2 list-disc pl-5 text-xs ${tone.text} opacity-90 space-y-0.5`}>
            {condition.observations.map((o, i) => <li key={i}>{o}</li>)}
          </ul>
        )}
        <p className={`mt-2 text-[10px] ${tone.text} opacity-70`}>This is what the AI sees in your photo. Look at your plant too to be sure.</p>
      </div>

      {condition.overall === 'dying' && (
        <div className="rounded-2xl border border-red-200 bg-white p-4">
          <p className="text-sm font-bold text-red-700 mb-2">Act now to try to save it</p>
          <ol className="space-y-1.5">
            {URGENT_STEPS.map((s, i) => (
              <li key={i} className="flex gap-2 text-sm text-zinc-800">
                <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-red-600 text-[11px] font-bold text-white">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {advices.map((a) => (
        <div key={a.id} className="rounded-2xl border border-zinc-200 bg-white">
          <button
            onClick={() => setOpen(open === a.id ? null : a.id)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
          >
            <span>
              <span className="block text-sm font-bold text-zinc-900">{a.title}</span>
              <span className="block text-xs text-zinc-500">{a.tagalog}</span>
            </span>
            {open === a.id ? <MdExpandLess className="text-xl text-zinc-400" /> : <MdExpandMore className="text-xl text-zinc-400" />}
          </button>
          {open === a.id && (
            <div className="space-y-3 border-t border-zinc-100 px-4 py-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-1">Why this may happen</p>
                <ul className="list-disc pl-5 text-sm text-zinc-700 space-y-0.5">{a.causes.map((c, i) => <li key={i}>{c}</li>)}</ul>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-1">What to do</p>
                <ol className="list-decimal pl-5 text-sm text-zinc-800 space-y-1">{a.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              </div>
              <p className="text-sm text-zinc-700"><strong>So it does not happen again:</strong> {a.prevent}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
