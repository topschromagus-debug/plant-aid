import { useState, useRef, useCallback, useEffect } from 'react';
import { MdCheckCircle, MdErrorOutline, MdClose } from 'react-icons/md';
import ConfirmDialog from '../../../components/ConfirmDialog';
import {
  archivePlant, restorePlant, deletePlantPermanently, plantDisplayName, GARDEN_UPDATE_ERROR,
} from '../../../service/plantLifecycle';
import EditPlantDialog from '../components/EditPlantDialog.jsx';
import { updateUserPlant } from '../../PlantDetail/services/PlantDetailService';

/**
 * Everything the user can do to a plant's place in the garden, with the dialogs and feedback:
 * stop caring (confirm), restore, delete permanently (confirm), rename.
 * Used by My Garden and by Plant Detail so both behave the same.
 *
 * `onChanged(kind, plant)` runs after the change was SAVED (kind: 'archived' | 'restored' | 'deleted' | 'edited'),
 * so a page updates its list only when persistence succeeded.
 *
 * Guards: a ref blocks a second operation synchronously (double click / double tap), the dialog
 * stays open and disabled while working, and closes only on success or an explicit Cancel.
 */
export default function usePlantLifecycleActions({ userId, onChanged }) {
  const [pending, setPending] = useState(null); // { kind: 'stop' | 'delete' | 'edit', plant }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [workingIds, setWorkingIds] = useState(() => new Set());
  const [toast, setToast] = useState(null); // { text, tone }
  const lock = useRef(false);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const closeDialog = useCallback(() => {
    if (lock.current) return; // never dismiss while saving
    setPending(null);
    setError(null);
  }, []);

  const mark = (id, on) => setWorkingIds((prev) => {
    const next = new Set(prev);
    if (on) next.add(id); else next.delete(id);
    return next;
  });

  const requestStop = useCallback((plant) => { setError(null); setPending({ kind: 'stop', plant }); }, []);
  const requestDelete = useCallback((plant) => { setError(null); setPending({ kind: 'delete', plant }); }, []);
  const requestEdit = useCallback((plant) => { setError(null); setPending({ kind: 'edit', plant }); }, []);

  const confirm = useCallback(async (payload) => {
    if (!pending || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const { kind, plant } = pending;
    const name = plantDisplayName(plant);
    try {
      if (kind === 'stop') {
        const res = await archivePlant(userId, plant.id);
        setToast({ text: `${name} has been removed from your active garden.`, tone: 'ok' });
        onChanged?.('archived', res.plant);
      } else if (kind === 'delete') {
        await deletePlantPermanently(userId, plant.id);
        setToast({ text: `${name} has been permanently deleted.`, tone: 'ok' });
        onChanged?.('deleted', plant);
      } else if (kind === 'edit') {
        const nickname = String(payload?.nickname ?? '').trim();
        await updateUserPlant(plant.id, { nickname });
        setToast({ text: 'Plant updated.', tone: 'ok' });
        onChanged?.('edited', { ...plant, nickname });
      }
      setPending(null);
    } catch (err) {
      console.warn('[plant lifecycle]', kind, err?.code || err?.message);
      setError(GARDEN_UPDATE_ERROR); // never the raw Firestore error
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [pending, userId, onChanged]);

  const restore = useCallback(async (plant) => {
    if (lock.current || workingIds.has(plant.id)) return;
    lock.current = true;
    mark(plant.id, true);
    const name = plantDisplayName(plant);
    try {
      const res = await restorePlant(userId, plant.id);
      setToast({
        text: `${name} is back in your garden.${res.needsCheck ? ' Check its soil and take a new photo when you can.' : ''}`,
        tone: 'ok',
      });
      onChanged?.('restored', res.plant);
    } catch (err) {
      console.warn('[plant lifecycle] restore', err?.code || err?.message);
      setToast({ text: err?.code === 'deleting' ? 'This plant is being deleted. Finish deleting it first.' : GARDEN_UPDATE_ERROR, tone: 'error' });
    } finally {
      lock.current = false;
      mark(plant.id, false);
    }
  }, [userId, onChanged, workingIds]);

  const plant = pending?.plant;
  const name = plant ? plantDisplayName(plant) : '';

  const ui = (
    <>
      {pending?.kind === 'stop' && (
        <ConfirmDialog
          tone="calm"
          title={`Stop caring for ${name}?`}
          message="This plant will be removed from your active garden. Its upcoming care tasks and reminders will stop, but its care history and photos will be preserved."
          confirmLabel="Stop caring"
          busy={busy}
          error={error}
          onConfirm={() => confirm()}
          onCancel={closeDialog}
        />
      )}
      {pending?.kind === 'delete' && (
        <ConfirmDialog
          tone="danger"
          title={`Permanently delete ${name}?`}
          message="This will remove the plant, its associated care schedules, photos, scan history, and progress records. This action cannot be undone."
          confirmLabel="Delete permanently"
          busy={busy}
          error={error}
          onConfirm={() => confirm()}
          onCancel={closeDialog}
        />
      )}
      {pending?.kind === 'edit' && (
        <EditPlantDialog plant={plant} busy={busy} error={error} onSave={(nickname) => confirm({ nickname })} onCancel={closeDialog} />
      )}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-6 z-[130] w-[calc(100vw-2rem)] max-w-md"
        >
          <div className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 shadow-xl text-sm font-semibold border ${toast.tone === 'error'
            ? 'bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-200 border-red-200 dark:border-red-900'
            : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 border-emerald-200 dark:border-emerald-900'}`}
          >
            {toast.tone === 'error'
              ? <MdErrorOutline className="text-xl flex-shrink-0 mt-px" />
              : <MdCheckCircle className="text-xl flex-shrink-0 mt-px text-[#1b6b51] dark:text-emerald-400" />}
            <span className="flex-1 break-words">{toast.text}</span>
            <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} className="w-6 h-6 flex items-center justify-center opacity-60 hover:opacity-100">
              <MdClose />
            </button>
          </div>
        </div>
      )}
    </>
  );

  return { requestStop, requestDelete, requestEdit, restore, workingIds, ui };
}
