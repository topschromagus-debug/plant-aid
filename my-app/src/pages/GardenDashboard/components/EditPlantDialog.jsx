import { useState } from 'react';

export default function EditPlantDialog({ plant, busy, error, onSave, onCancel }) {
  const [nickname, setNickname] = useState(plant?.nickname || '');
  const valid = nickname.trim().length > 0 && nickname.trim().length <= 60;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-plant-title"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto"
      onClick={busy ? undefined : onCancel}
    >
      <form
        className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white dark:bg-zinc-900 border border-transparent dark:border-zinc-700 rounded-3xl shadow-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (valid && !busy) onSave(nickname); }}
      >
        <h2 id="edit-plant-title" className="text-base font-extrabold text-black dark:text-white">Edit plant</h2>
        <label className="block">
          <span className="text-xs font-bold text-[#47464a] dark:text-zinc-300">Plant name</span>
          <input
            autoFocus
            value={nickname}
            maxLength={60}
            onChange={(e) => setNickname(e.target.value)}
            className="mt-1 w-full min-h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1b6b51]"
          />
        </label>
        {error && <p role="alert" className="text-xs text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900 rounded-xl px-3 py-2">{error}</p>}
        <div className="flex gap-3">
          <button type="button" onClick={onCancel} disabled={busy} className="flex-1 min-h-11 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-600 dark:text-zinc-200 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={!valid || busy} className="flex-1 min-h-11 rounded-xl bg-[#1b6b51] hover:bg-[#237157] text-white text-sm font-bold disabled:opacity-60 flex items-center justify-center">
            {busy ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
