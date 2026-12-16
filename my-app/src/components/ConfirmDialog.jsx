import { useEffect, useRef } from 'react';
import { MdWarningAmber, MdSpa } from 'react-icons/md';

/**
 * Confirmation dialog. Controlled: render it only while a confirmation is pending.
 *
 * tone="danger" (default) is for destructive actions (red button); tone="calm" is for reversible
 * ones such as stopping care for a plant (green button).
 *
 * While `busy` the dialog can not be dismissed and the confirm button is disabled, so a second click
 * can never start a second operation. The dialog scrolls on short screens, so its buttons stay reachable.
 */
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  error = null,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);
  const danger = tone === 'danger';

  // Focus the SAFE choice first, and let Escape cancel (unless an operation is running).
  useEffect(() => { cancelRef.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onCancel?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto"
      onClick={busy ? undefined : onCancel}
    >
      <div
        className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white dark:bg-zinc-900 border border-transparent dark:border-zinc-700 rounded-3xl shadow-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 flex-shrink-0 rounded-xl flex items-center justify-center ${danger ? 'bg-red-50 dark:bg-red-950/40' : 'bg-emerald-50 dark:bg-emerald-950/40'}`}>
            {danger
              ? <MdWarningAmber className="text-red-500 text-xl" />
              : <MdSpa className="text-[#1b6b51] dark:text-emerald-400 text-xl" />}
          </div>
          <div className="min-w-0">
            <h2 id="confirm-title" className="text-base font-extrabold text-black dark:text-white break-words">{title}</h2>
            <p id="confirm-message" className="text-sm text-[#47464a] dark:text-zinc-300 mt-1 leading-relaxed">{message}</p>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900 rounded-xl px-3 py-2">{error}</p>
        )}
        <div className="flex gap-3">
          <button
            ref={cancelRef}
            onClick={onCancel}
            disabled={busy}
            className="flex-1 min-h-11 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-600 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-all"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
            className={`flex-1 min-h-11 py-2.5 rounded-xl text-white text-sm font-bold disabled:opacity-60 active:scale-[0.97] transition-all flex items-center justify-center gap-2 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#1b6b51] hover:bg-[#237157]'}`}
          >
            {busy
              ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
