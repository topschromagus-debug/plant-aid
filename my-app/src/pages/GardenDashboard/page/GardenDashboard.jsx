import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import * as Md from 'react-icons/md';
import { IoLeaf } from 'react-icons/io5';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../Auth/Service/AuthContext';
import { Topbar, FullPageLoader, MobileNav, Footer } from '../../../components/index';

import {
  loadGardenDashboard,
  completeReminder,
  uncompleteReminder,
  computeGardenStats,
  
} from '../services/GardenService.js';
import { useLiveUserPlants } from '../../../hooks/useLiveUserPlants';
import { isPlantActive, visibleTasks } from '../../../algorithms/plantLifecycle';
import usePlantLifecycleActions from '../hooks/usePlantLifecycleActions.jsx';
import MyPlantsSection from '../components/MyPlantsSection.jsx';

import { PlantListModal } from '../components/FeaturePlantCard.jsx';
import { isReminderDone } from '../utils/gardenUtils.jsx';
import {AddSpecimenModal,CareScheduleList,ClimateControlModal,FeaturedPlantCard,
  QuickActions,StatCards,WeatherStrip
} from '../components/index.js'

export default function GardenDashboard() {
  const { userProfile, currentUser } = useAuth();
  const navigate    = useNavigate();
  const userId      = currentUser?.uid;
  const displayName = userProfile?.name || currentUser?.displayName || 'Botanist';
  const firstName   = displayName.split(' ')[1] || displayName.split(' ')[0];

  const [gardenData, setGardenData] = useState({
    userPlants: [], archivedPlants: [], featuredPlant: null, todayReminders: [],
    stats: { totalPlants: 0, healthScorePct: 100, healthyCount: 0, sickCount: 0, warningCount: 0 },
  });
  const [loading,          setLoading]          = useState(true);
  const [error,            setError]            = useState(null);
  const [showAddModal,     setShowAddModal]     = useState(false);
  const [showClimateModal, setShowClimateModal] = useState(false);
  const [showPlantList,    setShowPlantList]    = useState(false);

  // NEW: which plant the featured card is currently showing.
  // null = fall back to gardenData.featuredPlant (most recent).
  const [selectedPlant, setSelectedPlant] = useState(null);

  // Every plant (active + archived) as last seen. Seeded by the first load, then kept current by a
  // live listener, so archiving in another tab or device updates this page without a refresh.
  const [livePlants, setLivePlants] = useState(null);
  const allPlants = useMemo(
    () => livePlants ?? [...gardenData.userPlants, ...(gardenData.archivedPlants || [])],
    [livePlants, gardenData.userPlants, gardenData.archivedPlants],
  );
  const allRef = useRef(allPlants);
  useEffect(() => { allRef.current = allPlants; }, [allPlants]);
  useLiveUserPlants(userId, setLivePlants);

  const activeList   = useMemo(() => allPlants.filter(isPlantActive), [allPlants]);
  const archivedList = useMemo(
    () => allPlants.filter((p) => !isPlantActive(p)).sort((a, b) => (b.archivedAt?.toMillis?.() ?? 0) - (a.archivedAt?.toMillis?.() ?? 0)),
    [allPlants],
  );
  const stats = useMemo(() => computeGardenStats(activeList), [activeList]); // archived plants are not counted

  // After a change was SAVED, show it right away (the live listener confirms it).
  const handlePlantChanged = useCallback((kind, plant) => {
    const base = allRef.current;
    setLivePlants(kind === 'deleted'
      ? base.filter((p) => p.id !== plant.id)
      : base.map((p) => (p.id === plant.id ? { ...p, ...plant } : p)));
    if (kind !== 'edited') setSelectedPlant(null);
  }, []);

  const actions = usePlantLifecycleActions({ userId, onChanged: handlePlantChanged });
  const openPlant = useCallback((p) => navigate(`/plants/${p.plantId || p.id}?up=${p.id}`), [navigate]);

  const loadData = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      setGardenData(await loadGardenDashboard(userId));
      setSelectedPlant(null); // reset selection on fresh load
    } catch (err) {
      console.error('Garden dashboard load error:', err);
      setError('Could not load garden data. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleToggleReminder = useCallback(async (reminder) => {
    const wasDone = isReminderDone(reminder);
    setGardenData((prev) => ({
      ...prev,
      todayReminders: prev.todayReminders.map((r) => {
        if (r.id !== reminder.id) return r;
        return typeof r.completed === 'boolean'
          ? { ...r, completed: !wasDone }
          : { ...r, status: wasDone ? 'PENDING' : 'COMPLETED' };
      }),
    }));
    try {
      if (wasDone) await uncompleteReminder(reminder.id);
      else         await completeReminder(reminder.id);
    } catch (err) {
      console.error('Toggle reminder error:', err);
      setGardenData((prev) => ({
        ...prev,
        todayReminders: prev.todayReminders.map((r) => {
          if (r.id !== reminder.id) return r;
          return typeof r.completed === 'boolean'
            ? { ...r, completed: wasDone }
            : { ...r, status: wasDone ? 'COMPLETED' : 'PENDING' };
        }),
      }));
    }
  }, []);

  const handleSpecimenAdded = useCallback(() => {
    setShowAddModal(false);
    loadData();
  }, [loadData]);

  if (loading) return <FullPageLoader message="Garden is loading, please wait" />;

  const userPlants     = activeList;
  const todayReminders = visibleTasks(gardenData.todayReminders, allPlants); // no tasks of archived plants
  const featuredPlant  = activeList[0] ?? null;
  const pendingCount   = todayReminders.filter((r) => !isReminderDone(r)).length;
  const displayedPlant = (selectedPlant && activeList.some((p) => p.id === selectedPlant.id)) ? selectedPlant : featuredPlant;

  return (
    <div className="bg-[#fbf8ff] min-h-screen text-[#1a1b22] antialiased overflow-x-hidden flex flex-col">

      <Topbar />
      <MobileNav />

      <main className="flex-grow max-w-7xl mx-auto px-4 md:px-6 py-8 md:py-10 space-y-5 w-full">

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-2.5 flex items-center gap-2">
            <span>⚠️</span> {error}
          </div>
        )}

        {/* ── Page header ─────────────────────────────────── */}
        <header className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#1b6b51]">Overview</p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#1a1b22] mt-0.5">My Garden</h2>
            <p className="text-xs text-[#47464a] mt-0.5">
              Welcome back, {firstName} · <strong>{stats.totalPlants}</strong> plant{stats.totalPlants !== 1 ? 's' : ''} · <strong>{stats.healthScorePct}%</strong> health
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 bg-black text-white px-4 py-2 rounded-xl text-xs font-bold hover:opacity-80 active:scale-95 transition-all shadow-sm"
          >
            <Md.MdAdd className="text-sm" />
            <p className={'hidden lg:block md:block'}>New Specimen</p>
          </button>
        </header>

        {/* ── Weather strip ────────────────────────────────── */}
        <WeatherStrip />

        {/* ── Stat cards ───────────────────────────────────── */}
        <StatCards
          stats={stats}
          pendingCount={pendingCount}
          navigate={navigate}
          onPlantsClick={() => setShowPlantList(true)}
        />

        {/* ── Your plants: Active / Archived, with the action menu ── */}
        <MyPlantsSection
          activePlants={activeList}
          archivedPlants={archivedList}
          workingIds={actions.workingIds}
          onView={openPlant}
          onEdit={actions.requestEdit}
          onStop={actions.requestStop}
          onRestore={actions.restore}
          onDelete={actions.requestDelete}
          onAdd={() => setShowAddModal(true)}
        />

        {/* ── Main 2-col layout ────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

          {/* Left: featured plant */}
          <div id="featured-plant" className="lg:col-span-3 scroll-mt-24">
            <FeaturedPlantCard
              plant={displayedPlant}
              allPlants={userPlants}
              onSelectPlant={setSelectedPlant}
              navigate={navigate}
            />
          </div>

          {/* Right: care schedule + quick actions */}
          <div className="lg:col-span-2 flex flex-col gap-3">
            <CareScheduleList
              reminders={todayReminders}
              onToggle={handleToggleReminder}
              navigate={navigate}
            />
            <QuickActions onClimate={() => setShowClimateModal(true)} navigate={navigate} />
          </div>
        </div>
      </main>

      <div className="pb-28 md:pb-0">
  <Footer />
</div>

      {/* Modals */}
      {showAddModal && (
        <AddSpecimenModal userId={userId} onClose={() => setShowAddModal(false)} onAdded={handleSpecimenAdded} />
      )}
      {showPlantList && (
        <PlantListModal
          plants={userPlants}
          onClose={() => setShowPlantList(false)}
          onSelect={(p) => {
            setSelectedPlant(p);
            setShowPlantList(false);
            document.getElementById('featured-plant')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />
      )}
      {showClimateModal && (
        <ClimateControlModal onClose={() => setShowClimateModal(false)} />
      )}
      {actions.ui}
    </div>
  );
}