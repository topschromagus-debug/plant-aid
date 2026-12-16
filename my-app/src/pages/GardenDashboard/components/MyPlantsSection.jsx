import { useState } from 'react';
import { MdArchive, MdRestore, MdSpa, MdDeleteForever } from 'react-icons/md';
import PlantActionMenu from '../../../components/PlantActionMenu';
import { FALLBACK_IMAGE } from '../constant/collection.js';
import { plantDisplayName } from '../../../service/plantLifecycle';

function Thumb({ url, alt }) {
  const [failedUrl, setFailedUrl] = useState(null); // keyed by url: a new url is retried without an effect
  const failed = failedUrl === url;
  return (
    <img
      src={!url || failed ? FALLBACK_IMAGE : url}
      alt={alt}
      loading="lazy"
      className="w-full h-full object-cover"
      onError={() => setFailedUrl(url)}
    />
  );
}

const dateText = (ts) => {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : null;
};

function PlantCard({ plant, archived, working, onView, onEdit, onStop, onRestore, onDelete }) {
  const name = plantDisplayName(plant);
  const deleting = Boolean(plant.deletionState);
  const when = dateText(plant.archivedAt);
  return (
    <li className={`group relative flex flex-col bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm ${working ? 'opacity-60 pointer-events-none' : ''}`}>
      <button
        type="button"
        onClick={onView}
        className="relative block w-full aspect-[16/10] bg-zinc-100 dark:bg-zinc-800 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1b6b51]"
        aria-label={archived ? `View history of ${name}` : `View details of ${name}`}
      >
        <span className={`block w-full h-full ${archived ? 'grayscale opacity-80' : ''}`}><Thumb url={plant.imageUrl} alt={name} /></span>
        {archived && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 bg-zinc-900/80 text-white text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full">
            <MdArchive className="text-xs" /> {deleting ? 'Deleting' : 'Archived'}
          </span>
        )}
      </button>
      <div className="absolute top-2 right-2">
        <PlantActionMenu
          name={name}
          archived={archived}
          disabled={working}
          onView={onView}
          onEdit={onEdit}
          onStop={onStop}
          onRestore={deleting ? undefined : onRestore}
          onDelete={onDelete}
        />
      </div>
      <div className="p-3.5 flex-1 flex flex-col gap-1 min-w-0">
        <h4 className="text-sm font-extrabold text-zinc-900 dark:text-white truncate">{name}</h4>
        {plant.scientificName && <p className="text-xs italic text-zinc-500 dark:text-zinc-400 truncate">{plant.scientificName}</p>}
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
          {archived
            ? (deleting ? 'Deletion did not finish. Delete it again to complete it.' : `Stopped caring${when ? ` on ${when}` : ''}`)
            : (plant.currentStage || '—')}
        </p>
        {archived && (
          <div className="mt-2 flex gap-2">
            {deleting ? (
              <button type="button" onClick={onDelete} className="min-h-10 flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold">
                <MdDeleteForever className="text-base" /> Finish deleting
              </button>
            ) : (
              <button type="button" onClick={onRestore} className="min-h-10 flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1b6b51] hover:bg-[#237157] text-white text-xs font-bold">
                <MdRestore className="text-base" /> Restore plant
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * "Your plants" on My Garden: an Active / Archived switch and the plant cards, each with the
 * three-dot action menu. Archived plants keep their history and are NOT counted anywhere else.
 */
export default function MyPlantsSection({
  activePlants, archivedPlants, workingIds,
  onView, onEdit, onStop, onRestore, onDelete, onAdd,
}) {
  const [tab, setTab] = useState('active');
  const archived = tab === 'archived';
  const list = archived ? archivedPlants : activePlants;

  const tabBtn = (key, label, count) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => setTab(key)}
      className={`min-h-10 px-4 rounded-full text-xs font-bold transition-colors ${tab === key
        ? 'bg-[#1b6b51] text-white'
        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'}`}
    >
      {label} <span className="opacity-80">({count})</span>
    </button>
  );

  return (
    <section aria-labelledby="your-plants-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="your-plants-title" className="text-base font-extrabold text-zinc-900 dark:text-white">Your plants</h3>
        <div role="tablist" aria-label="Plant status" className="flex gap-2">
          {tabBtn('active', 'Active', activePlants.length)}
          {tabBtn('archived', 'Archived', archivedPlants.length)}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center text-center gap-2 bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl px-6 py-10">
          <MdSpa className="text-3xl text-[#1b6b51] dark:text-emerald-400" />
          <p className="text-sm font-bold text-zinc-800 dark:text-zinc-100">
            {archived ? 'No archived plants' : 'No plants in your active garden'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs">
            {archived
              ? 'When you stop caring for a plant, it appears here with its history and photos, and you can restore it any time.'
              : 'Add a plant to start getting care reminders.'}
          </p>
          {!archived && onAdd && (
            <button type="button" onClick={onAdd} className="mt-1 min-h-10 px-4 rounded-xl bg-black text-white text-xs font-bold">Add a plant</button>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {list.map((p) => (
            <PlantCard
              key={p.id}
              plant={p}
              archived={archived}
              working={workingIds?.has(p.id)}
              onView={() => onView(p)}
              onEdit={() => onEdit(p)}
              onStop={() => onStop(p)}
              onRestore={() => onRestore(p)}
              onDelete={() => onDelete(p)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
