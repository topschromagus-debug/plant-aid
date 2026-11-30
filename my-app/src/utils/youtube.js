// Safe helpers for YouTube data. URLs are always built from a validated video ID,
// never taken from API responses.

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

export const isValidVideoId = (id) => typeof id === 'string' && ID_RE.test(id);

export const thumbnailUrl = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
export const watchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
// youtube-nocookie = YouTube's privacy-enhanced embed. autoplay stays off; the user presses play.
export const embedUrl = (id) =>
  `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1&autoplay=0`;

export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (!s) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
