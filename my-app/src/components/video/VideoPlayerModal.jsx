import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MdClose, MdOpenInNew } from 'react-icons/md';
import { FaYoutube } from 'react-icons/fa';
import { embedUrl, watchUrl } from '../../utils/youtube';

// Only one player exists at a time (the parent holds a single `video`), the iframe is
// created only after the user opens it, and unmounting it stops playback.
export default function VideoPlayerModal({ video, onClose }) {
  useEffect(() => {
    // Capture on window so Escape closes only this modal, not a parent modal.
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-3xl bg-white dark:bg-[#1a1a1a] rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-start justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-black dark:text-white line-clamp-2">{video.title}</h3>
            <p className="text-xs text-[#47464a] dark:text-gray-400 truncate">{video.channel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video"
            className="w-10 h-10 shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 flex items-center justify-center"
          >
            <MdClose className="text-lg text-zinc-600 dark:text-zinc-200" />
          </button>
        </div>
        <div className="relative w-full aspect-video bg-black">
          <iframe
            src={embedUrl(video.id)}
            title={video.title}
            className="absolute inset-0 w-full h-full"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-[#47464a] dark:text-gray-400">
          <span className="flex items-center gap-1.5"><FaYoutube className="text-red-600 text-base" /> Video hosted on YouTube</span>
          <a
            href={watchUrl(video.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#1b6b51] hover:opacity-75 min-h-[40px]"
          >
            Watch on YouTube <MdOpenInNew />
          </a>
        </div>
      </div>
    </div>,
    document.body,
  );
}
