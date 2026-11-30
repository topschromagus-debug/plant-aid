import { useEffect, useRef, useState, useCallback } from 'react';
import { MdRefresh, MdOndemandVideo } from 'react-icons/md';
import { fetchVideoRecommendations } from '../../service/youtubeService';
import VideoCard from './VideoCard';
import VideoSkeleton from './VideoSkeleton';
import VideoPlayerModal from './VideoPlayerModal';
import useVideoLanguage from './useVideoLanguage';

const MESSAGES = {
  empty: 'No relevant videos found for this topic yet.',
  quota: 'Video suggestions have reached their daily limit. Please check back later.',
  unavailable: 'Video suggestions are unavailable right now.',
  network: 'Could not load videos. Check your connection and try again.',
  rate_limited: 'Too many requests. Please wait a moment and try again.',
  invalid: 'Video suggestions are unavailable for this item.',
  unauthorized: 'Please sign in again to see video suggestions.',
};
const RETRYABLE = new Set(['unavailable', 'network', 'rate_limited']);


/**
 * Context-aware YouTube recommendations. Lazy: nothing is requested until the section
 * scrolls into view. Failures never affect the host page; if the server has no
 * YouTube key configured the section renders nothing.
 */
export default function VideoRecommendations({
  title = 'Watch and Learn',
  subtitle,
  disclaimer = 'Third-party educational videos from YouTube, not created or verified by Plant Aid.',
  type,
  topic,
  plant,
  scientificName,
  condition,
  topicOptions,
  compact = false,
}) {
  const [lang, setLang] = useVideoLanguage();
  const [activeTopic, setActiveTopic] = useState(topic);
  const [visible, setVisible] = useState(false);
  // Result is tagged with the request key it belongs to, so a stale result reads as "loading".
  const [loaded, setLoaded] = useState({ key: '', result: { status: 'idle', videos: [] } });
  const [reloadKey, setReloadKey] = useState(0);
  const [playing, setPlaying] = useState(null);
  const rootRef = useRef(null);
  const requestKey = [type, activeTopic, plant, scientificName, condition, lang, reloadKey].join('|');

  // Lazy-load: only start once the section is near the viewport.
  useEffect(() => {
    if (visible) return undefined;
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        io.disconnect();
      }
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    fetchVideoRecommendations({ type, topic: activeTopic, plant, sci: scientificName, condition, lang })
      .then((result) => { if (!cancelled) setLoaded({ key: requestKey, result }); });
    return () => { cancelled = true; };
  }, [visible, requestKey, type, activeTopic, plant, scientificName, condition, lang]);

  const closePlayer = useCallback(() => setPlaying(null), []);

  const state = loaded.key === requestKey ? loaded.result : { status: 'loading', videos: [] };
  // Server has no YouTube key: hide quietly, the rest of the page is unaffected.
  if (state.status === 'not_configured') return null;

  const loading = !visible || state.status === 'loading';

  return (
    <section ref={rootRef} className="space-y-3" aria-label={title}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-bold text-black dark:text-white">
            <MdOndemandVideo className="text-[#1b6b51] text-xl" /> {title}
          </h3>
          {subtitle && <p className="text-xs text-[#47464a] dark:text-gray-400 mt-0.5">{subtitle}</p>}
        </div>
        <div role="group" aria-label="Video language" className="flex rounded-full border border-[#c8c5ca]/60 overflow-hidden text-xs font-semibold">
          {[['en', 'English'], ['fil', 'Filipino']].map(([code, label]) => (
            <button
              key={code}
              type="button"
              aria-pressed={lang === code}
              onClick={() => setLang(code)}
              className={`px-3 py-2 min-h-[36px] transition-colors ${
                lang === code ? 'bg-black text-white' : 'bg-white dark:bg-zinc-900 text-[#47464a] dark:text-gray-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {topicOptions?.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {topicOptions.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={activeTopic === t.key}
              onClick={() => setActiveTopic(t.key)}
              className={`px-3.5 py-2 min-h-[36px] rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                activeTopic === t.key
                  ? 'bg-black text-white border-black'
                  : 'bg-white dark:bg-zinc-900 text-[#47464a] dark:text-gray-300 border-[#c8c5ca]/60 hover:border-[#1b6b51]/40'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {loading && <VideoSkeleton compact={compact} />}

      {state.status === 'ok' && (
        <div className={`flex gap-3 overflow-x-auto snap-x pb-2 [scrollbar-width:none] sm:grid sm:overflow-visible ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
          {state.videos.map((v) => (
            <div key={v.id} className="w-[75%] shrink-0 snap-start sm:w-auto">
              <VideoCard video={v} onPlay={setPlaying} />
            </div>
          ))}
        </div>
      )}

      {MESSAGES[state.status] && (
        <div role="status" className="flex items-center justify-between gap-3 flex-wrap rounded-2xl border border-dashed border-[#c8c5ca] px-4 py-4 text-sm text-[#47464a] dark:text-gray-400">
          <span>{MESSAGES[state.status]}</span>
          {RETRYABLE.has(state.status) && (
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl border border-[#c8c5ca] text-xs font-semibold hover:border-[#1b6b51]"
            >
              <MdRefresh /> Retry
            </button>
          )}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-[#47464a]/80 dark:text-gray-500">{disclaimer}</p>

      {playing && <VideoPlayerModal video={playing} onClose={closePlayer} />}
    </section>
  );
}
