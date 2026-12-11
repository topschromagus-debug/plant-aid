import { useState, useMemo } from 'react';
import { MdCheckCircle, MdWarningAmber, MdLightbulbOutline, MdEventAvailable, MdAdd } from 'react-icons/md';
import {
  PROBLEM_CATEGORIES,
  PROBLEMS,
  problemsByCategory,
  getProblemAdvice,
  commonProblemsForPlant,
  careGuideLine,
  isCommonForPlant,
} from '../../../service/plantProblems';
import { createFollowUpTask } from '../../../service/careSchedule';
import AskPlantAid from '../../PlantDetail/components/AskPlantAid';

/**
 * Symptom-based tips for ONE plant:
 * pick a category (leaf color, leaf damage, wilting, stem, growth, pests &
 * diseases) → pick what you see → get causes, what to do, and prevention,
 * tailored to this plant's care guide.
 *
 * Props:
 *  plant          catalog plant (name, category, sunlight, wateringFrequency, pests, diseases…)
 *  userId         signed-in user
 *  userPlantId    the user's garden copy of this plant (null if not in garden)
 *  onAddToGarden  optional: () => Promise — adds the plant (system then builds its care tasks)
 */
export default function PlantProblemPanel({ plant, userId, userPlantId, onAddToGarden, detectedIds = [], photoCondition = null }) {
  const found = detectedIds.filter((id) => PROBLEMS.some((p) => p.id === id));
  const firstFound = found.length ? PROBLEMS.find((p) => p.id === found[0]) : null;
  const [categoryId, setCategoryId] = useState(firstFound?.category ?? 'damage');
  const [problemId,  setProblemId]  = useState(firstFound?.id ?? null);
  const [taskState,  setTaskState]  = useState(null); // null | 'saving' | 'done' | 'error'
  const [adding,     setAdding]     = useState(false);

  const watchOut = useMemo(() => commonProblemsForPlant(plant), [plant]);
  const symptoms = problemsByCategory(categoryId);
  const advice   = problemId ? getProblemAdvice(problemId, plant) : null;
  const guide    = careGuideLine(plant);

  const pick = (id, cat) => {
    if (cat) setCategoryId(cat);
    setProblemId(id);
    setTaskState(null);
  };

  const remind = async () => {
    if (!advice || !userPlantId) return;
    setTaskState('saving');
    try {
      await createFollowUpTask({
        userId,
        userPlantId,
        plantName: plant.name,
        problemTitle: advice.title,
        firstStep: advice.steps[0],
      });
      setTaskState('done');
    } catch {
      setTaskState('error');
    }
  };

  const addToGarden = async () => {
    if (!onAddToGarden) return;
    setAdding(true);
    try { await onAddToGarden(); } finally { setAdding(false); }
  };

  return (
    <div className="space-y-5">
      {guide && (
        <p className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-sm text-emerald-900">
          <strong className="font-bold">Care guide:</strong> {guide.replace(/^.*?care guide: /, '')}
        </p>
      )}

      {photoCondition?.checked && found.length === 0 && (
        <p className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-sm text-emerald-900">
          <strong className="font-bold">Your plant looks healthy in the photo.</strong> If you notice a problem later, pick what you see below.
        </p>
      )}

      {found.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-red-500 mb-2">
            Found in your photo
          </p>
          <div className="flex flex-wrap gap-2">
            {found.map((id) => {
              const p = PROBLEMS.find((x) => x.id === id);
              return (
                <button
                  key={id}
                  onClick={() => pick(p.id, p.category)}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    problemId === id ? 'border-red-400 bg-red-100 text-red-800' : 'border-red-200 bg-red-50 text-red-700 hover:border-red-400'
                  }`}
                >
                  <MdWarningAmber className="text-sm" /> {p.title}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {watchOut.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-2">
            Common problems for {plant.name}
          </p>
          <div className="flex flex-wrap gap-2">
            {watchOut.map((p) => (
              <button
                key={p.id}
                onClick={() => pick(p.id, p.category)}
                className="flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:border-amber-400"
              >
                <MdWarningAmber className="text-sm" /> {p.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="text-sm font-bold text-zinc-900 mb-2">What do you see on your plant? <span className="font-normal text-zinc-500">(Ano ang napapansin mo?)</span></p>
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {PROBLEM_CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => { setCategoryId(c.id); setProblemId(null); }}
              className={`whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                categoryId === c.id ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white text-zinc-600 border-zinc-200 hover:border-emerald-400'
              }`}
            >
              {c.label}
              <span className={`ml-1 font-normal ${categoryId === c.id ? 'text-white/60' : 'text-zinc-400'}`}>· {c.tagalog}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {symptoms.map((s) => {
          const common = isCommonForPlant(s, plant);
          return (
            <button
              key={s.id}
              onClick={() => pick(s.id)}
              className={`text-left rounded-xl border px-4 py-3 transition-colors ${
                problemId === s.id ? 'border-emerald-500 bg-emerald-50' : 'border-zinc-200 bg-white hover:border-emerald-300'
              }`}
            >
              <span className="block text-sm font-semibold text-zinc-900">{s.title}</span>
              <span className="block text-xs text-zinc-500">{s.tagalog}</span>
              {common && <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">Common for this plant</span>}
            </button>
          );
        })}
      </div>

      {advice && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">Tips for {plant.name}</p>
            <h4 className="text-lg font-bold text-zinc-900 leading-snug">{advice.title}</h4>
            <p className="text-xs text-zinc-500">{advice.tagalog}</p>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-1.5">Why this may be happening</p>
            <ul className="space-y-1">
              {advice.causes.map((c, i) => (
                <li key={i} className="flex gap-2 text-sm text-zinc-700">
                  <MdWarningAmber className={`mt-0.5 flex-shrink-0 ${i === 0 ? 'text-amber-500' : 'text-zinc-300'}`} />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-1.5">What to do</p>
            <ol className="space-y-2">
              {advice.steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm text-zinc-800">
                  <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>

          <p className="flex gap-2 rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-700">
            <MdLightbulbOutline className="mt-0.5 flex-shrink-0 text-emerald-600" />
            <span><strong>So it does not happen again:</strong> {advice.prevent}</span>
          </p>

          {userPlantId ? (
            <button
              onClick={remind}
              disabled={taskState === 'saving' || taskState === 'done'}
              className={`w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition-colors ${
                taskState === 'done' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-zinc-900 text-white hover:bg-emerald-700'
              } disabled:cursor-default`}
            >
              {taskState === 'done'
                ? <><MdCheckCircle /> Done! We will remind you to check it in 3 days</>
                : <><MdEventAvailable /> {taskState === 'saving' ? 'Adding…' : 'Remind me to check this plant in 3 days'}</>}
            </button>
          ) : onAddToGarden ? (
            <button
              onClick={addToGarden}
              disabled={adding}
              className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold bg-zinc-900 text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <MdAdd /> {adding ? 'Adding…' : `Add ${plant.name} to My Garden (we make the care tasks for you)`}
            </button>
          ) : (
            <p className="text-xs text-zinc-500">Save this plant to My Garden to get reminders for it.</p>
          )}
          {taskState === 'error' && <p className="text-xs text-red-500">Could not add the task. Please try again.</p>}

          <AskPlantAid
            key={advice.id}
            masterPlant={plant}
            plantName={plant.name}
            presetQuestion={`${advice.title}. Ano ang dapat kong gawin?`}
            examples={[`${advice.tagalog}. Ano ang gagawin ko?`, 'Gaano kadalas ko ito didiligan?']}
          />
        </div>
      )}
    </div>
  );
}
