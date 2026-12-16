/* eslint-disable react-refresh/only-export-components -- test harness, not app code */
// Test-only: the real My Plants section, action menu and confirm dialogs. No Firebase writes.
//   ?mode=mock  a stand-in "service" that succeeds after a delay (counts calls on window.__calls)
//   ?mode=real  the real lifecycle hook with the browser offline, to show the friendly error
import '../../src/index.css';
import { useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '../../src/context/ThemeContext.jsx';
import MyPlantsSection from '../../src/pages/GardenDashboard/components/MyPlantsSection.jsx';
import ConfirmDialog from '../../src/components/ConfirmDialog.jsx';
import usePlantLifecycleActions from '../../src/pages/GardenDashboard/hooks/usePlantLifecycleActions.jsx';

const T = (iso) => ({ toDate: () => new Date(iso), toMillis: () => new Date(iso).getTime() });
const seed = [
  { id: 'a', nickname: 'Oregano', scientificName: 'Origanum vulgare', currentStage: 'Vegetative Growth' },
  { id: 'b', nickname: 'A very long plant nickname that must wrap or truncate without breaking the layout', scientificName: 'Monstera deliciosa Liebm.', currentStage: 'Early Growth' },
  { id: 'c', nickname: 'Basil', currentStage: 'Mature' },
  { id: 'd', nickname: 'Desert Rose', status: 'ARCHIVED', archived: true, archivedAt: T('2026-01-05T00:00:00Z') },
];
window.__calls = { archive: 0, restore: 0, delete: 0 };
const mode = new URLSearchParams(location.search).get('mode') || 'mock';

function Mock() {
  const [plants, setPlants] = useState(seed);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const act = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    window.__calls[pending.kind] += 1;
    await new Promise((r) => setTimeout(r, 700));
    setPlants((ps) => (pending.kind === 'delete'
      ? ps.filter((p) => p.id !== pending.plant.id)
      : ps.map((p) => (p.id === pending.plant.id ? { ...p, status: 'ARCHIVED', archived: true, archivedAt: T('2026-03-10T00:00:00Z') } : p))));
    setBusy(false);
    setPending(null);
  }, [busy, pending]);
  const restore = (p) => {
    window.__calls.restore += 1;
    setPlants((ps) => ps.map((x) => (x.id === p.id ? { ...x, status: 'ACTIVE', archived: false } : x)));
  };
  const active = plants.filter((p) => !p.archived);
  const archived = plants.filter((p) => p.archived);
  const name = pending?.plant.nickname;
  return (
    <>
      <MyPlantsSection
        activePlants={active}
        archivedPlants={archived}
        workingIds={new Set()}
        onView={() => {}}
        onEdit={() => {}}
        onStop={(p) => setPending({ kind: 'archive', plant: p })}
        onRestore={restore}
        onDelete={(p) => setPending({ kind: 'delete', plant: p })}
        onAdd={() => {}}
      />
      {pending?.kind === 'archive' && (
        <ConfirmDialog tone="calm" title={`Stop caring for ${name}?`} message="This plant will be removed from your active garden. Its upcoming care tasks and reminders will stop, but its care history and photos will be preserved." confirmLabel="Stop caring" busy={busy} onConfirm={act} onCancel={() => !busy && setPending(null)} />
      )}
      {pending?.kind === 'delete' && (
        <ConfirmDialog title={`Permanently delete ${name}?`} message="This will remove the plant, its associated care schedules, photos, scan history, and progress records. This action cannot be undone." confirmLabel="Delete permanently" busy={busy} onConfirm={act} onCancel={() => !busy && setPending(null)} />
      )}
    </>
  );
}

function Real() {
  const [plants] = useState(seed);
  const a = usePlantLifecycleActions({ userId: 'u1', onChanged: () => {} });
  return (
    <>
      <MyPlantsSection
        activePlants={plants.filter((p) => !p.archived)}
        archivedPlants={plants.filter((p) => p.archived)}
        workingIds={a.workingIds}
        onView={() => {}}
        onEdit={a.requestEdit}
        onStop={a.requestStop}
        onRestore={a.restore}
        onDelete={a.requestDelete}
      />
      {a.ui}
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <div className="px-4 py-6 bg-[#fbf8ff] min-h-screen max-w-7xl mx-auto">{mode === 'real' ? <Real /> : <Mock />}</div>
  </ThemeProvider>,
);
