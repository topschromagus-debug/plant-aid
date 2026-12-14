import { MdEventAvailable } from 'react-icons/md';
import { buildPreventiveCare } from '../../../service/preventiveCare';

/**
 * "Keep it healthy": six preventive care recommendations for ONE plant.
 * Purely derived from the plant's care guide (see buildPreventiveCare), so it
 * writes nothing and creates no tasks. The tasks it mentions are made by the
 * existing care schedule when the plant is added to the garden.
 *
 * Props:
 *  plant          care guide / catalog plant
 *  looksHealthy   true when the photo showed no visible problem (or no photo yet);
 *                 false when the photo showed symptoms: the heading then says "Keep X healthy"
 *  inGarden       the plant is in the user's garden
 *  weather        optional { isRainy, hot }
 *  weatherNote    reason of a weather adjustment already applied to this plant's watering task
 *  sheltered      indoor plant (ignore rain)
 *  generalNote    optional text when the species is uncertain
 */
export default function HealthyCareRecommendations({ plant, looksHealthy = true, inGarden = false, weather = null, weatherNote = '', sheltered = false, generalNote = '' }) {
  const care = buildPreventiveCare({ plant, weather, weatherNote, sheltered, inGarden });

  return (
    <section
      aria-label="Keep it healthy"
      className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 dark:border-emerald-800/60 dark:bg-emerald-950/30"
    >
      <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">Keep it healthy</p>
      <h4 className="mt-1 text-lg font-bold leading-snug text-zinc-900 break-words dark:text-zinc-50">
        {looksHealthy ? `${care.name} looks healthy` : `Keep ${care.name} healthy`}
      </h4>
      <p className="text-xs text-zinc-600 dark:text-zinc-300">{looksHealthy ? 'Walang problema' : 'Pag-iwas sa problema'}</p>

      {generalNote && <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">{generalNote}</p>}

      <ol className="mt-4 space-y-3">
        {care.items.map((it, i) => (
          <li key={it.id} className="flex gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white dark:bg-emerald-500 dark:text-emerald-950"
            >
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{it.title}</p>
              <p className="text-sm text-zinc-700 break-words dark:text-zinc-200">{it.message}</p>
              {it.adjustment && (
                <p className="mt-1 rounded-lg bg-white/70 px-2.5 py-1.5 text-xs text-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-200">
                  <strong>Today:</strong> {it.adjustment}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>

      <p className="mt-4 flex gap-2 border-t border-emerald-200 pt-3 text-xs text-zinc-700 dark:border-emerald-800/60 dark:text-zinc-200">
        <MdEventAvailable className="mt-0.5 flex-shrink-0 text-base text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
        <span>{care.footer}</span>
      </p>
    </section>
  );
}
