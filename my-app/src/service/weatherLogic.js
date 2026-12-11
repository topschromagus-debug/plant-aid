// ============================================================
// weatherLogic.js
// Pure helpers for the weather card (no Firebase, unit-tested).
// ============================================================

/**
 * Make "today" in the 5-day forecast agree with the current weather.
 *
 * Why: the forecast API only returns the 3-hour slots that are still
 * ahead today. In the late afternoon those are the cooler evening
 * hours, so "today's high" could show 29° while it is 30° right now.
 * We fold the live current reading (and its high/low) into today's
 * bucket so the high is never lower than the current temperature.
 */
export function mergeTodayWithCurrent(daily, current, now = new Date()) {
  if (!Array.isArray(daily) || !daily.length || !current) return daily;
  const todayKey = now.toDateString();
  return daily.map((d) => {
    if (d?.key !== todayKey) return d;
    const highs = [d.max, current.temp, current.tempMax].filter((n) => Number.isFinite(n));
    const lows  = [d.min, current.temp, current.tempMin].filter((n) => Number.isFinite(n));
    const max = Math.max(...highs);
    const min = Math.min(...lows);
    return {
      ...d,
      max,
      min,
      temp: max,
      humidity: Number.isFinite(current.humidity) ? current.humidity : d.humidity,
      isRainy: Boolean(d.isRainy || current.isRainy),
    };
  });
}

/** How often the weather card refreshes itself while the page is open. */
export const WEATHER_REFRESH_MS = 30 * 60 * 1000; // 30 minutes
