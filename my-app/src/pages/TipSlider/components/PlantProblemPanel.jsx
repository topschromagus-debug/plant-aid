import { useState, useMemo } from 'react';
import { MdCheckCircle, MdWarningAmber, MdInfoOutline, MdLightbulbOutline, MdEventAvailable, MdAdd } from 'react-icons/md';
import {
  PROBLEM_CATEGORIES,
  PROBLEMS,
  problemsByCategory,
  getProblemAdvice,
  commonProblemsForPlant,
  careGuideLine,
  isCommonForPlant,
  HEALTHY_CATEGORY_ID,
  HEALTH_STATES,
  getHealthState,
} from '../../../service/plantProblems';
import ScrollRow from '../../../components/ScrollRow';
import HealthyCareRecommendations from './HealthyCareRecommendations';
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
export default function PlantProblemPanel({
  plant, userId, userPlantId, onAddToGarden,
  detectedIds = [], photoCondition = null,
  fromScan = false,          // true right after a scan: a missing check means "not assessed"
  latestHealth = null,       // saved latest assessment { state, at } of a garden plant
  weatherNote = '', sheltered = false,
}) {
  const found = detectedIds.filter((id) => PROBLEMS.some((p) => p.id === id));
  const firstFound = found.length ? PROBLEMS.find((p) => p.id === found[0]) : null;

  // The photo's own assessment (this scan) wins; otherwise the plant's last saved one.
  // Opening the tips without any assessment says nothing about the plant (null).
  const photoState = photoCondition ? getHealthState(photoCondition) : (fromScan ? HEALTH_STATES.NOT_ASSESSED : null);
  const savedState = !photoCondition && !fromScan && Object.values(HEALTH_STATES).includes(latestHealth?.state) ? latestHealth.state : null;
  const healthState = photoState ?? savedState;
  const looksHealthyNow = healthState === HEALTH_STATES.HEALTHY_APPEARANCE;

  // What is shown follows the assessment (it can arrive after the panel opened) until the
  // user picks something themselves. Picking only changes the view: the AI / saved
  // assessment itself is never overwritten.
  const [picked, setPicked] = useState(null); // { categoryId, problemId } once the user chooses
  const autoCategory = firstFound?.category ?? (looksHealthyNow ? HEALTHY_CATEGORY_ID : 'damage');
  const categoryId = picked?.categoryId ?? autoCategory;
  const problemId  = picked ? picked.problemId : (firstFound?.id ?? null);
  const [taskState,  setTaskState]  = useState(null); // null | 'saving' | 'done' | 'error'
  const [adding,     setAdding]     = useState(false);

  const watchOut = useMemo(() => commonProblemsForPlant(plant), [plant]);
  const symptoms = problemsByCategory(categoryId);
  const advice   = problemId ? getProblemAdvice(problemId, plant) : null;
  const guide    = careGuideLine(plant);
  const healthyView = categoryId === HEALTHY_CATEGORY_ID;
  const uncertainSpecies = !plant?.id && !plant?.wateringFrequency && !plant?.sunlight;

  const pick = (id, cat) => {
    setPicked({ categoryId: cat ?? categoryId, problemId: id });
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
        <p className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-100">
          <strong className="font-bold">Care guide:</strong> {guide.replace(/^.*?care guide: /, '')}
        </p>
      )}

      {photoState === HEALTH_STATES.HEALTHY_APPEARANCE && found.length === 0 && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-100">
          <p><strong className="font-bold">Your plant looks healthy in the photo.</strong> If you notice a problem later, pick what you see below.</p>
          <p className="mt-1 text-xs opacity-80">This is only what the photo shows. It cannot see roots or other hidden problems.</p>
        </div>
      )}
      {savedState === HEALTH_STATES.HEALTHY_APPEARANCE && (
        <p className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-100">
          <strong className="font-bold">Your last photo check looked healthy.</strong> Scan again to see how it is now.
        </p>
      )}
      {healthState === HEALTH_STATES.INCONCLUSIVE && (
        <p className="flex gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:border-amber-800/60 dark:text-amber-100">
          <MdInfoOutline className="mt-0.5 flex-shrink-0 text-base" aria-hidden="true" />
          <span>We couldn&apos;t clearly assess your plant&apos;s condition from this photo. Try taking a closer image of its leaves.</span>
        </p>
      )}
      {fromScan && healthState === HEALTH_STATES.NOT_ASSESSED && (
        <p className="flex gap-2 rounded-xl bg-zinc-50 border border-zinc-200 px-4 py-3 text-sm text-zinc-700 dark:bg-zinc-900/50 dark:border-zinc-700 dark:text-zinc-200">
          <MdInfoOutline className="mt-0.5 flex-shrink-0 text-base" aria-hidden="true" />
          <span>The photo check did not finish, so your plant&apos;s condition was not assessed. You can still pick what you see below, or scan again.</span>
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
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-0.5">
            Common problems for {plant.name}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">
            {photoState === HEALTH_STATES.HEALTHY_APPEARANCE && found.length === 0
              ? 'No obvious symptoms detected in the current photo. These are only things to watch for.'
              : 'Possible symptoms to watch for. Tap one to learn what to check.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {watchOut.map((p) => (
              <button
                key={p.id}
                onClick={() => pick(p.id, p.category)}
                className="flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-left text-xs font-semibold text-amber-800 hover:border-amber-400 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
              >
                <MdWarningAmber className="text-sm" /> {p.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="text-sm font-bold text-zinc-900 mb-2">What do you see on your plant? <span className="font-normal text-zinc-500">(Ano ang napapansin mo?)</span></p>
        <ScrollRow className="gap-2" role="group" label="What do you see on your plant?" activeKey={categoryId}>
          {PROBLEM_CATEGORIES.map((c) => {
            const on = categoryId === c.id;
            const isHealthy = c.id === HEALTHY_CATEGORY_ID;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setPicked({ categoryId: c.id, problemId: null })}
                className={`inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-full border px-3.5 py-2 text-left text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 font-semibold transition-colors ${
                  on
                    ? (isHealthy
                        ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-500 dark:text-emerald-950 dark:border-emerald-500'
                        : 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100')
                    : 'bg-white text-zinc-600 border-zinc-200 hover:border-emerald-400 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-700'
                }`}
              >
                {isHealthy && on && <MdCheckCircle className="text-sm flex-shrink-0" aria-hidden="true" />}
                <span>
                  {c.label}
                  <span className={`ml-1 font-normal ${on ? 'opacity-70' : 'text-zinc-400'}`}>· {c.tagalog}</span>
                </span>
              </button>
            );
          })}
        </ScrollRow>
      </div>

      {healthyView && (
        <HealthyCareRecommendations
          plant={plant}
          looksHealthy={photoState === HEALTH_STATES.HEALTHY_APPEARANCE || healthState === null}
          inGarden={Boolean(userPlantId)}
          weatherNote={weatherNote}
          sheltered={sheltered}
          generalNote={uncertainSpecies ? 'We do not have a saved care guide for this plant yet, so this advice is general until the plant is confirmed.' : ''}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {!healthyView && symptoms.map((s) => {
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
