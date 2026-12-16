import { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { MdMoreVert, MdVisibility, MdEdit, MdSpa, MdRestore, MdDeleteForever, MdHistory } from 'react-icons/md';

/**
 * Three-dot action menu for one plant (My Garden cards, Plant Detail header).
 *
 * Works with mouse, touch and keyboard (no hover needed): Enter/Space/click opens it, arrows move,
 * Escape or an outside tap closes it. It is drawn in a portal with fixed positioning, so no card or
 * scroll container can clip it, and it flips upward / stays inside the viewport on small screens.
 *
 * Active plant:   View details · Edit plant · Stop caring for plant · Delete permanently
 * Archived plant: View plant history · Restore plant · Delete permanently
 */
export default function PlantActionMenu({
  name = 'plant',
  archived = false,
  disabled = false,
  onView,
  onEdit,
  onStop,
  onRestore,
  onDelete,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const items = archived
    ? [
        { key: 'view', label: 'View plant history', icon: MdHistory, run: onView },
        { key: 'restore', label: 'Restore plant', icon: MdRestore, run: onRestore },
        { key: 'delete', label: 'Delete permanently', icon: MdDeleteForever, run: onDelete, danger: true },
      ]
    : [
        { key: 'view', label: 'View details', icon: MdVisibility, run: onView },
        { key: 'edit', label: 'Edit plant', icon: MdEdit, run: onEdit },
        { key: 'stop', label: 'Stop caring for plant', icon: MdSpa, run: onStop },
        { key: 'delete', label: 'Delete permanently', icon: MdDeleteForever, run: onDelete, danger: true },
      ];
  const shown = items.filter((i) => typeof i.run === 'function');

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) btnRef.current?.focus();
  }, []);

  // Place the menu next to the button, inside the viewport. It follows the button on scroll / resize
  // (mobile browsers fire both when the address bar hides), instead of closing by surprise.
  const place = useCallback(() => {
    if (!btnRef.current || !menuRef.current) return;
    const b = btnRef.current.getBoundingClientRect();
    const m = menuRef.current.getBoundingClientRect();
    const margin = 8;
    let top = b.bottom + 4;
    if (top + m.height > window.innerHeight - margin) top = Math.max(margin, b.top - m.height - 4);
    let left = b.right - m.width;
    left = Math.min(Math.max(margin, left), window.innerWidth - m.width - margin);
    setPos((p) => (p.top === top && p.left === left ? p : { top, left }));
  }, []);

  useLayoutEffect(() => { if (open) place(); }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    menuRef.current?.querySelector('[role="menuitem"]')?.focus({ preventScroll: true });
    const onDown = (e) => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return;
      close(false);
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, close, place]);

  const onMenuKey = (e) => {
    const els = [...menuRef.current.querySelectorAll('[role="menuitem"]')];
    const i = els.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus({ preventScroll: true }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus({ preventScroll: true }); }
    else if (e.key === 'Tab') close(false);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        aria-label={`Actions for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
        className={`w-11 h-11 sm:w-9 sm:h-9 flex items-center justify-center rounded-full bg-white/90 dark:bg-zinc-800/90 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 shadow-sm hover:bg-white dark:hover:bg-zinc-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1b6b51] disabled:opacity-50 transition-colors ${className}`}
      >
        <MdMoreVert className="text-xl" />
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${name}`}
          onKeyDown={onMenuKey}
          style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 120 }}
          className="min-w-[13.5rem] max-w-[calc(100vw-1rem)] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-2xl shadow-xl py-1.5"
        >
          {shown.map((it) => {
            const Icon = it.icon;
            return (
              <button
                key={it.key}
                role="menuitem"
                type="button"
                onClick={(e) => { e.stopPropagation(); close(false); it.run(); }}
                className={`w-full min-h-11 flex items-center gap-3 px-4 py-2.5 text-left text-sm font-semibold focus:outline-none focus-visible:bg-emerald-50 dark:focus-visible:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors ${it.danger ? 'text-red-600 dark:text-red-400' : 'text-zinc-800 dark:text-zinc-100'}`}
              >
                <Icon className="text-lg flex-shrink-0" />
                <span>{it.label}</span>
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </>
  );
}
