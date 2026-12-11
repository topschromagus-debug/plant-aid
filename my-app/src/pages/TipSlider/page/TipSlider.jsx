// ============================================================
// TipSlider.jsx  →  Plant Tips
// Every plant in the Plant Directory, each with symptom-based tips
// (leaf color, leaf damage, wilting, stem, growth, pests & diseases)
// tailored to that plant's care guide. General gardening tips stay
// below as a secondary section.
// ============================================================

import { useState, useEffect, useMemo, useCallback } from 'react';
import { MdSearch, MdClose, MdWaterDrop, MdWbSunny, MdCheckCircle } from 'react-icons/md';
import { IoLeaf } from 'react-icons/io5';

import { Topbar, FullPageLoader, MobileNav } from '../../../components/index';
import { useAuth } from '../../Auth/Service/AuthContext';
import { fetchAllPlants, inferCategory, addPlantToGarden } from '../../PlantDirectory/services/PlantService';
import { sunlightLabel } from '../../PlantDetail/services/PlantDetailService';
import { fetchGardenPlants } from '../../../service/careSchedule';
import { incrementTipViews } from '../services/PlantTip';
import { AllTipsGrid, DeepDiveModal } from '../components/index';
import PlantProblemPanel from '../components/PlantProblemPanel';

const CATEGORIES = ['All', 'My Garden', 'Flowering', 'Foliage', 'Herbal', 'Ornamental', 'Succulents', 'Other'];
const FALLBACK_IMG = 'https://placehold.co/150x150/ecfdf5/10b981?text=Plant';

function PlantCard({ plant, inGarden, onOpen }) {
  return (
    <button
      onClick={onOpen}
      className="group flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-3 text-left transition-all hover:border-emerald-400 hover:shadow-md"
    >
      <img
        src={plant.imageUrl || FALLBACK_IMG}
        alt={plant.name}
        onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = FALLBACK_IMG; }}
        className="h-14 w-14 flex-shrink-0 rounded-xl object-cover bg-emerald-50"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-zinc-900">{plant.name}</p>
        <p className="truncate text-xs italic text-zinc-400">{plant.scientificName}</p>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-zinc-500">
          {Number(plant.wateringFrequency) > 0 && (
            <span className="inline-flex items-center gap-0.5"><MdWaterDrop className="text-sky-500" /> every {plant.wateringFrequency}d</span>
          )}
          {plant.sunlight && (
            <span className="inline-flex items-center gap-0.5"><MdWbSunny className="text-amber-500" /> {sunlightLabel(plant.sunlight)}</span>
          )}
          {inGarden && (
            <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700"><MdCheckCircle /> In my garden</span>
          )}
        </div>
      </div>
      <span className="hidden sm:block text-xs font-bold text-emerald-700 opacity-0 group-hover:opacity-100">Tips →</span>
    </button>
  );
}

export default function PlantTips() {
  const { currentUser } = useAuth();
  const userId = currentUser?.uid ?? null;

  const [plants,   setPlants]   = useState([]);
  const [garden,   setGarden]   = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  const [search,   setSearch]   = useState('');
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState(null);
  const [selectedTip, setSelectedTip] = useState(null);

  const load = useCallback(async () => {
    try {
      const [all, mine] = await Promise.all([
        fetchAllPlants(),
        userId ? fetchGardenPlants(userId).catch(() => []) : Promise.resolve([]),
      ]);
      setPlants(all.map((p) => ({ ...p, category: inferCategory(p) })));
      setGarden(mine);
      setError(null);
    } catch (err) {
      console.error('Plant tips load error:', err);
      setError('Could not load plants. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  // plantId → the user's garden copy
  const gardenByPlant = useMemo(() => {
    const map = new Map();
    for (const up of garden) if (up.plantId && !map.has(up.plantId)) map.set(up.plantId, up);
    return map;
  }, [garden]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plants.filter((p) => {
      if (category === 'My Garden' && !gardenByPlant.has(p.id)) return false;
      if (category !== 'All' && category !== 'My Garden' && p.category !== category) return false;
      if (!q) return true;
      return [p.name, p.scientificName, p.description].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [plants, search, category, gardenByPlant]);

  const handleAddToGarden = useCallback(async () => {
    if (!userId || !selected) return;
    await addPlantToGarden(userId, selected);
    const mine = await fetchGardenPlants(userId).catch(() => []);
    setGarden(mine);
  }, [userId, selected]);

  const handleDeepDive = useCallback(async (tip) => {
    setSelectedTip(tip);
    try { await incrementTipViews(tip.id); } catch { /* views are optional */ }
  }, []);

  useEffect(() => {
    document.body.style.overflow = selected ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [selected]);

  if (loading) return <FullPageLoader message="Loading plant tips" />;

  const selectedGarden = selected ? gardenByPlant.get(selected.id) : null;

  return (
    <div className="bg-[#fbf8ff] text-[#1a1b22] min-h-screen flex flex-col overflow-x-hidden pb-28 md:pb-0">
      <Topbar />
      <div className="block lg:hidden"><MobileNav /></div>

      <main className="flex-grow px-4 md:px-6 py-10 w-full max-w-6xl mx-auto">
        <header className="mb-6">
          <span className="text-xs font-semibold text-black/50 tracking-widest uppercase">Plant Tips</span>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight mt-1">What is wrong with my plant?</h1>
          <p className="text-base text-[#47464a] max-w-2xl mt-2 leading-relaxed">
            Pick your plant, then pick what you see, like yellow or dry leaves. We will tell you why it happens and what to do. <span className="text-zinc-400">(Pumili ng halaman at ng problema.)</span>
          </p>
        </header>

        <div className="relative mb-4">
          <MdSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-xl text-zinc-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search a plant, e.g. Oregano, Aloe Vera, Rose"
            className="w-full rounded-2xl border border-zinc-200 bg-white py-3.5 pl-12 pr-4 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-3 [scrollbar-width:none] mb-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold ${
                category === c ? 'bg-black text-white border-black' : 'bg-white text-[#47464a] border-[#c8c5ca]/60 hover:border-[#1b6b51]/40'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <p className="mb-4 text-sm text-zinc-500">{filtered.length} plant{filtered.length === 1 ? '' : 's'}</p>

        {error ? (
          <p className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center text-zinc-500">
            <IoLeaf className="mb-2 text-3xl text-emerald-300" />
            No plants found.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((p) => (
              <PlantCard key={p.id} plant={p} inGarden={gardenByPlant.has(p.id)} onOpen={() => setSelected(p)} />
            ))}
          </div>
        )}

        {/* General tips (kept as a secondary section) */}
        <section className="mt-16">
          <h2 className="text-xl font-bold tracking-tight mb-1">General gardening tips</h2>
          <p className="text-sm text-[#47464a] mb-4">Short tips for any plant, by topic.</p>
          <AllTipsGrid onDeepDive={handleDeepDive} />
        </section>
      </main>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSelected(null)} />
          <div className="relative w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#fbf8ff] p-5 sm:p-7 shadow-2xl">
            <div className="mb-4 flex items-start gap-3">
              <img
                src={selected.imageUrl || FALLBACK_IMG}
                alt={selected.name}
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = FALLBACK_IMG; }}
                className="h-16 w-16 flex-shrink-0 rounded-2xl object-cover bg-emerald-50"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">{selected.category}</p>
                <h3 className="text-xl font-bold leading-tight">{selected.name}</h3>
                <p className="text-sm italic text-zinc-400">{selected.scientificName}</p>
              </div>
              <button onClick={() => setSelected(null)} aria-label="Close" className="rounded-full p-2 hover:bg-zinc-100">
                <MdClose className="text-xl" />
              </button>
            </div>
            <PlantProblemPanel
              key={selected.id}
              plant={selected}
              userId={userId}
              userPlantId={selectedGarden?.id ?? null}
              onAddToGarden={userId ? handleAddToGarden : undefined}
            />
          </div>
        </div>
      )}

      {selectedTip && <DeepDiveModal tip={selectedTip} onClose={() => setSelectedTip(null)} />}
    </div>
  );
}
