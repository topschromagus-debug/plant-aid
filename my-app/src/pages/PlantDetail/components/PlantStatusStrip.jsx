import { useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../../firebase/firebase';
import { followUpDue } from '../../../algorithms/growthAssessment';

const toDate = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

const PLACES = [
  { id: 'indoor', label: 'Indoors', patch: { placement: 'indoor', rainExposure: null } },
  { id: 'outdoor-exposed', label: 'Outdoors, in the rain', patch: { placement: 'outdoor', rainExposure: 'exposed' } },
  { id: 'outdoor-sheltered', label: 'Outdoors, under a roof', patch: { placement: 'outdoor', rainExposure: 'sheltered' } },
];

function currentPlace(p) {
  if (p.placement === 'indoor') return 'indoor';
  if (p.placement === 'outdoor') return p.rainExposure === 'sheltered' ? 'outdoor-sheltered' : 'outdoor-exposed';
  return null;
}

/**
 * Where the plant lives (drives the weather rules), how its growth stage was
 * decided, and a shortcut for a follow-up scan.
 */
export default function PlantStatusStrip({ userPlant, onChanged }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const place = currentPlace(userPlant);
  const assessedAt = toDate(userPlant.stageAssessedAt);
  const due = followUpDue(assessedAt, userPlant.stageNextCheckAt ? Math.max(0, (toDate(userPlant.stageNextCheckAt) - (assessedAt ?? new Date())) / 86400000) : 30);

  const choose = async (p) => {
    setSaving(true);
    setError(null);
    try {
      await updateDoc(doc(db, 'userPlants', userPlant.id), p.patch);
      onChanged?.(p.patch);
    } catch {
      setError('Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-[#c8c5ca]/60 bg-white/70 p-3 text-xs text-[#1a1b22] dark:bg-zinc-900/70 dark:text-zinc-100">
      <div>
        <p className="font-semibold">Where does this plant live?</p>
        <p className="mt-0.5 text-[#47464a] dark:text-zinc-400">PlantAid only changes watering for rain when it knows the plant is outdoors and not sheltered.</p>
        <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Plant location">
          {PLACES.map((p) => (
            <button key={p.id} role="radio" aria-checked={place === p.id} disabled={saving} onClick={() => choose(p)}
              className={`rounded-full border px-3 py-1.5 font-semibold ${place === p.id ? 'border-[#1b6b51] bg-[#1b6b51] text-white' : 'border-[#c8c5ca] bg-white text-[#1a1b22] dark:bg-zinc-800 dark:text-zinc-100'}`}>
              {p.label}
            </button>
          ))}
        </div>
        {!place && <p className="mt-1 text-amber-700 dark:text-amber-300">Not set yet: rain will not change this plant's watering.</p>}
        {error && <p className="mt-1 text-red-600">{error}</p>}
      </div>

      <div>
        <p className="font-semibold">Growth stage: {userPlant.currentStage || 'Early Growth'}</p>
        {userPlant.stageReason ? (
          <p className="mt-0.5 text-[#47464a] dark:text-zinc-400">
            {userPlant.stageReason}
            {assessedAt && ` Last assessed ${assessedAt.toLocaleDateString()}.`}
            {userPlant.stageConfidence != null && ` Confidence ${Math.round(userPlant.stageConfidence * 100)}%.`}
          </p>
        ) : (
          <p className="mt-0.5 text-[#47464a] dark:text-zinc-400">Not assessed yet. The stage is decided from what your photos show, never from how many days passed.</p>
        )}
        {(due || userPlant.stageNeedsFollowUp) && (
          <Link to={`/diagnostic-scan?plant=${userPlant.id}`} className="mt-2 inline-block rounded-full bg-[#1b6b51] px-3 py-1.5 font-bold text-white">
            Take a follow-up photo
          </Link>
        )}
      </div>
    </div>
  );
}
