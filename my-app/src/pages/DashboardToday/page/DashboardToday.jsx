import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../../Auth/Service/AuthContext';
import {
  loadDashboardData,
  completeReminder,
} from '../services/DashboardServices.js';

import {CalendarCard,DailyCare,MyPlantsStrip,UpcomingTasks,WeatherInsight} from '../components/index'
import { useGreeting } from '../../../utils/useGreeting';
import { postponeWateringForRain, ensureCareSchedules } from '../../../service/careSchedule';
import { isRainToday } from '../../../service/careLogic';
import { updateAllGrowthStages } from '../../../service/growthAuto';
import { Footer, MobileNav, Topbar, FullPageLoader } from '../../../components/index';




// ─────────────────────────────────────────────────────────────
// Main – DashboardToday
// ─────────────────────────────────────────────────────────────
export default function DashboardToday() {
  const { userProfile, currentUser } = useAuth();
  const displayName = userProfile?.name || currentUser?.displayName || 'there';
  const firstName   = displayName.split(' ')[0];
  const userId      = currentUser?.uid;

  const greeting = useGreeting();

  // ── Dashboard data state ─────────────────────────────────
  const [dashData, setDashData] = useState({
    userPlants:        [],
    todayReminders:    [],
    upcomingReminders: [],
    recentJournals:    [],
  });
  const [loadingData, setLoadingData] = useState(true);
  const [dataError,   setDataError]   = useState(null);
  const [rainNotice,  setRainNotice]  = useState(null);
  const [scheduleNotice, setScheduleNotice] = useState(null);
  const [growthNotice,   setGrowthNotice]   = useState(null);
  const rainCheckedRef = useRef(false);

  // ── Load Firestore data on mount ─────────────────────────
  useEffect(() => {
    if (!userId) return;

    (async () => {
      setLoadingData(true);
      setDataError(null);
      try {
        // The system fills in care tasks for any plant that has none yet.
        const scheduled = await ensureCareSchedules(userId);
        if (scheduled > 0) {
          setScheduleNotice(`PlantAid created care tasks for ${scheduled} plant${scheduled === 1 ? '' : 's'} from their care guides.`);
        }
        // Growth stages move forward automatically (days in garden, care done).
        const grown = await updateAllGrowthStages(userId);
        if (grown.length > 0) {
          setGrowthNotice(
            grown.length === 1
              ? `${grown[0].name} moved to ${grown[0].stage}.`
              : `${grown.length} plants moved to a new growth stage.`,
          );
        }
        const data = await loadDashboardData(userId);
        setDashData(data);
      } catch (err) {
        console.error('Dashboard data error:', err);
        setDataError('Failed to load dashboard data. Please check your connection and refresh.');
      } finally {
        setLoadingData(false);
      }
    })();
  }, [userId]);

  // ── Rain-aware watering: when rain is expected today, the system
  //    moves today's watering tasks to tomorrow. Runs on every weather
  //    refresh (every 30 minutes and when the user comes back to the app),
  //    so sudden rain that was not in the forecast is also caught.
  //    Safe to repeat: each task is moved at most once per day. ──
  const handleWeatherLoaded = useCallback(async (current, daily) => {
    if (!userId || rainCheckedRef.current) return;   // a check is already running
    if (!isRainToday(current, daily)) return;
    rainCheckedRef.current = true;
    try {
      const moved = await postponeWateringForRain(userId);
      const place = current?.cityName ? ` in ${current.cityName}` : '';
      if (moved.length > 0) {
        setRainNotice(
          `Rain is expected today${place}, so ${moved.length} watering task${moved.length === 1 ? ' was' : 's were'} moved to tomorrow.`,
        );
        const data = await loadDashboardData(userId);
        setDashData(data);
      } else {
        setRainNotice((prev) => prev ?? `Rain is expected today${place}. No manual watering needed today.`);
      }
    } catch (err) {
      console.warn('Rain adjustment failed:', err);
    } finally {
      rainCheckedRef.current = false;
    }
  }, [userId]);

  // ── Complete a reminder (optimistic update) ──────────────
  const handleCompleteReminder = useCallback(async (reminderId) => {
    setDashData((prev) => ({
      ...prev,
      todayReminders: prev.todayReminders.map((r) =>
        r.id === reminderId ? { ...r, status: 'COMPLETED', completed: true } : r,
      ),
    }));

    try {
      await completeReminder(reminderId);
    } catch (err) {
      console.error('Could not complete reminder:', err);
      setDashData((prev) => ({
        ...prev,
        todayReminders: prev.todayReminders.map((r) =>
          r.id === reminderId ? { ...r, status: 'PENDING', completed: false } : r,
        ),
      }));
    }
  }, []);

  // ── Show full-page loader while Firebase is fetching ─────
  if (loadingData) {
    return <FullPageLoader message="Loading your garden" />;
  }

  return (
    <div className="bg-[#fbf8ff] text-[#1a1b22] pb-28 md:pb-8 min-h-screen flex flex-col antialiased selection:bg-emerald-100 selection:text-emerald-900">
      <Topbar/>
      <div className="block md:hidden">
  <MobileNav />
</div>

      <main className="flex-grow max-w-7xl mx-auto px-4 md:px-6 py-10 w-full ">
        {/* Editorial Header */}
        <header className="mb-8 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#1b6b51]">Today</p>
          <h1 className="text-3xl font-extrabold text-zinc-900 tracking-tight">
            {greeting}, {firstName}.
          </h1>
          <p className="text-sm text-[#47464a]">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
            })}
          </p>
        </header>

        {/* Error banner */}
        {dataError && (
          <div className="mb-6 bg-red-50 border border-red-100 text-red-600 text-sm rounded-2xl px-4 py-3 flex items-center gap-2">
            <span className="text-base">⚠️</span>
            {dataError}
          </div>
        )}

        {/* Auto-schedule notice */}
        {scheduleNotice && (
          <div className="mb-6 bg-emerald-50 border border-emerald-100 text-emerald-800 text-sm rounded-2xl px-4 py-3 flex items-center gap-2">
            <span className="text-base">🌱</span>
            {scheduleNotice}
          </div>
        )}

        {growthNotice && (
          <div className="mb-6 bg-lime-50 border border-lime-100 text-lime-800 text-sm rounded-2xl px-4 py-3 flex items-center gap-2">
            <span className="text-base">🌿</span>
            Growth update: {growthNotice}
          </div>
        )}

        {/* Rain notice */}
        {rainNotice && (
          <div className="mb-6 bg-sky-50 border border-sky-100 text-sky-800 text-sm rounded-2xl px-4 py-3 flex items-center gap-2">
            <span className="text-base">🌧️</span>
            {rainNotice}
          </div>
        )}

        {/* Bento Grid */}
        <div className="grid grid-cols-12 gap-6">
          <WeatherInsight onWeatherLoaded={handleWeatherLoaded} />

          {dashData.userPlants.length > 0 && (
            <MyPlantsStrip userPlants={dashData.userPlants} />
          )}

          <CalendarCard  todayReminders={dashData.todayReminders} />
          <DailyCare
            todayReminders={dashData.todayReminders}
            onComplete={handleCompleteReminder}
          />
          <UpcomingTasks upcomingReminders={dashData.upcomingReminders} />
        </div>
      </main>

      <Footer />
    </div>
  );
}