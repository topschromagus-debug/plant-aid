import { MdCheckCircle, MdErrorOutline, MdLibraryAdd, MdRefresh, MdYard } from 'react-icons/md';

/**
 * Persistent save feedback shown with the scan result (the modal can be closed).
 * saveStatus: 'saving' | 'saved' | 'error' | 'manual'
 *   manual – Auto-Save is off: explicit "Save to My Collection" button.
 * "Saved" is only shown after the database confirmed the write.
 */
export default function SaveStatusBar({ saveStatus, saveError, onSave, onViewCollection }) {
  if (!saveStatus || saveStatus === 'confirm') return null;

  const base = 'w-full max-w-3xl flex items-center gap-3 rounded-2xl px-4 py-3 text-sm';

  if (saveStatus === 'saving') {
    return (
      <div role="status" className={`${base} bg-[#f4f2fd] border border-[#c8c5ca]/50 text-[#47464a]`}>
        <span className="w-4 h-4 border-2 border-[#1b6b51]/30 border-t-[#1b6b51] rounded-full animate-spin flex-shrink-0" />
        <span className="font-semibold">Saving plant and photo…</span>
      </div>
    );
  }
  if (saveStatus === 'saved') {
    return (
      <div role="status" className={`${base} bg-[#e8f8f1] border border-[#1b6b51]/20 text-[#1b6b51]`}>
        <MdCheckCircle className="text-lg flex-shrink-0" />
        <span className="font-semibold">Added to My Collection</span>
        {onViewCollection && (
          <button onClick={onViewCollection} className="ml-auto inline-flex items-center gap-1 text-xs font-bold underline whitespace-nowrap">
            <MdYard /> View
          </button>
        )}
      </div>
    );
  }
  if (saveStatus === 'error') {
    return (
      <div role="alert" className={`${base} bg-red-50 border border-red-100 text-red-600`}>
        <MdErrorOutline className="text-lg flex-shrink-0" />
        <span className="min-w-0">{saveError || 'Plant identified, but saving failed. Please try again.'}</span>
        <button onClick={onSave} className="ml-auto inline-flex items-center gap-1 bg-red-600 text-white text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap active:scale-95">
          <MdRefresh /> Retry save
        </button>
      </div>
    );
  }
  // manual
  return (
    <div className={`${base} bg-white border border-[#c8c5ca]/60 text-[#47464a]`}>
      <span className="min-w-0">Auto-Save is off. Add this plant when you&apos;re ready.</span>
      <button onClick={onSave} className="ml-auto inline-flex items-center gap-1.5 bg-black text-white text-xs font-bold px-4 py-2 rounded-full whitespace-nowrap active:scale-95">
        <MdLibraryAdd /> Save to My Collection
      </button>
    </div>
  );
}
