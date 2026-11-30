import { memo } from 'react';
import { MdPlayArrow } from 'react-icons/md';
import { FaYoutube } from 'react-icons/fa';
import { thumbnailUrl, formatDuration } from '../../utils/youtube';

function VideoCard({ video, onPlay }) {
  const duration = formatDuration(video.durationSeconds);
  return (
    <button
      type="button"
      onClick={() => onPlay(video)}
      aria-label={`Play video: ${video.title}`}
      className="group text-left w-full bg-white dark:bg-zinc-900 border border-[#c8c5ca]/50 dark:border-zinc-700/50 rounded-2xl overflow-hidden hover:border-[#1b6b51]/50 hover:shadow-md transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b6b51]"
    >
      <div className="relative aspect-video bg-zinc-100 dark:bg-zinc-800">
        <img
          src={thumbnailUrl(video.id)}
          alt=""
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
        />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="w-12 h-12 rounded-full bg-black/65 text-white flex items-center justify-center group-hover:bg-[#1b6b51] transition-colors">
            <MdPlayArrow className="text-3xl" />
          </span>
        </span>
        {duration && (
          <span className="absolute bottom-2 right-2 bg-black/80 text-white text-[11px] font-semibold px-1.5 py-0.5 rounded">
            {duration}
          </span>
        )}
      </div>
      <div className="p-3 space-y-1.5">
        <h4 className="text-sm font-semibold text-black dark:text-white leading-snug line-clamp-2">{video.title}</h4>
        <p className="text-xs text-[#47464a] dark:text-gray-400 truncate">{video.channel}</p>
        <p className="flex items-center gap-1 text-[11px] text-[#47464a] dark:text-gray-400">
          <FaYoutube className="text-red-600 text-sm" /> Watch on YouTube
        </p>
      </div>
    </button>
  );
}

export default memo(VideoCard);
