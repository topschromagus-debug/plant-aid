import { Children, useCallback, useEffect, useRef, useState } from 'react';
import { MdChevronLeft, MdChevronRight } from 'react-icons/md';

/**
 * One horizontally scrollable row of chips / tabs that works with every input method.
 *
 *  - touch / trackpad / shift+wheel : native overflow scrolling (nothing is hijacked)
 *  - mouse                          : prev / next arrows + click-and-drag
 *  - keyboard                       : children stay normal tab stops; the browser scrolls a
 *                                     focused child into view; arrows are real buttons too
 *  - everything fits                : no arrows are rendered, no extra space is reserved
 *
 * Overflow is measured (scrollWidth vs clientWidth), never inferred from the item count, and
 * re-measured when the row, its children or the viewport resize.
 *
 * Props:
 *  className   classes for the scrolling list (gap, padding, alignment)
 *  label       accessible name of the row (e.g. "What do you see on your plant?")
 *  role        optional ARIA role for the list ("group", "tablist", …)
 *  activeKey   change it when the selection changes to keep the selected child visible
 */
export default function ScrollRow({ children, className = 'gap-2', label, role, activeKey, ...rest }) {
  const listRef = useRef(null);
  const drag = useRef({ id: null, startX: 0, startLeft: 0, moved: false });
  const raf = useRef(0);
  const count = Children.count(children);
  const [edge, setEdge] = useState({ overflow: false, start: true, end: true });

  const measure = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const overflow = el.scrollWidth - el.clientWidth > 1;
    const start = el.scrollLeft <= 1;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    setEdge((p) => (p.overflow === overflow && p.start === start && p.end === end ? p : { overflow, start, end }));
  }, []);

  const schedule = useCallback(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(measure);
  }, [measure]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return undefined;
    measure();
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(schedule);
      ro.observe(el);
      Array.from(el.children).forEach((c) => ro.observe(c));
    }
    window.addEventListener('resize', schedule);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(raf.current);
    };
  }, [measure, schedule, count]);

  // Keep the selected child fully visible (horizontal only, so the page never jumps vertically).
  // Deferred a frame so the arrows (which narrow the list) are laid out first; instant, not animated.
  useEffect(() => {
    const el = listRef.current;
    if (!el) return undefined;
    const id = requestAnimationFrame(() => {
      const on = el.querySelector('[aria-pressed="true"],[aria-selected="true"],[aria-current="page"],[aria-current="true"]');
      if (!on) return;
      const pad = 8;
      const r = on.getBoundingClientRect();
      const l = el.getBoundingClientRect();
      if (r.left < l.left + pad) el.scrollBy({ left: r.left - l.left - pad, behavior: 'instant' });
      else if (r.right > l.right - pad) el.scrollBy({ left: r.right - l.right + pad, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(id);
  }, [activeKey, edge.overflow]);

  const nudge = (dir) => {
    const el = listRef.current;
    if (el) el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.75) });
  };

  // Mouse drag only. Touch and pen keep native panning; clicks are untouched until the
  // pointer actually moves, and a drag swallows the click that follows it.
  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = listRef.current;
    drag.current = { id: e.pointerId, startX: e.clientX, startLeft: el.scrollLeft, moved: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    const el = listRef.current;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) < 6) return;
    if (!d.moved) {
      d.moved = true;
      el.setPointerCapture?.(e.pointerId);
      el.style.scrollBehavior = 'auto';
      el.style.cursor = 'grabbing';
    }
    el.scrollLeft = d.startLeft - dx;
  };
  const endDrag = (e) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    const el = listRef.current;
    el.releasePointerCapture?.(e.pointerId);
    el.style.scrollBehavior = '';
    el.style.cursor = '';
    d.id = null;
    if (d.moved) setTimeout(() => { d.moved = false; }, 0);
  };
  const swallowDragClick = (e) => {
    if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); }
  };

  const arrow = (dir) => (
    <button
      type="button"
      onClick={() => nudge(dir)}
      disabled={dir < 0 ? edge.start : edge.end}
      aria-label={dir < 0 ? `Scroll ${label || 'list'} left` : `Scroll ${label || 'list'} right`}
      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-emerald-500 hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-default disabled:opacity-35 disabled:hover:border-zinc-200 disabled:hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
    >
      {dir < 0 ? <MdChevronLeft className="text-xl" aria-hidden="true" /> : <MdChevronRight className="text-xl" aria-hidden="true" />}
    </button>
  );

  return (
    <div className="flex w-full min-w-0 items-center gap-1.5" data-scroll-row>
      {edge.overflow && arrow(-1)}
      <div
        ref={listRef}
        role={role}
        aria-label={label}
        onScroll={schedule}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={swallowDragClick}
        className={`flex min-w-0 flex-1 items-center overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-smooth py-1 motion-reduce:scroll-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden [&>*]:flex-shrink-0 ${edge.overflow ? 'md:cursor-grab' : ''} ${className}`}
        {...rest}
      >
        {children}
      </div>
      {edge.overflow && arrow(1)}
    </div>
  );
}
