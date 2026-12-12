import { MdKeyboardArrowDown } from 'react-icons/md';

// Shared "See more / See less" control for long dashboard lists. Presentation only:
// the parent decides what to show; nothing is removed from the underlying data.
export default function SeeMoreToggle({ expanded, hiddenCount, onToggle, controlsId, noun = 'more' }) {
  if (hiddenCount <= 0 && !expanded) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={controlsId}
      className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1 rounded-2xl text-sm font-bold text-emerald-700 transition-colors hover:bg-emerald-50"
    >
      {expanded ? 'See less' : `See ${hiddenCount} ${noun}`}
      <MdKeyboardArrowDown
        aria-hidden="true"
        className={`text-lg transition-transform duration-200 motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`}
      />
    </button>
  );
}
