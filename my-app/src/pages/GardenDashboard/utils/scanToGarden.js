// Pure helpers for the scan → garden flow. No Firebase imports so they can be
// unit-tested with `node --test`.

/** Every identified plant is auto-saved; there is no confidence gate (0 = disabled). */
export const MIN_AUTO_SAVE_CONFIDENCE = 0;

/**
 * Is this scan result a successful, confident identification?
 * Only these are auto-saved to the garden. Anything else (not a plant, no
 * usable name) is never saved as an identified plant.
 */
export function evaluateScanForSave(result) {
  if (!result?.isPlant) return { ok: false, reason: 'not-a-plant' };
  const top = result.suggestions?.[0];
  if (!top || typeof top.name !== 'string' || !top.name.trim() || top.name === 'Unknown') {
    return { ok: false, reason: 'no-identification' };
  }
  if (MIN_AUTO_SAVE_CONFIDENCE > 0 && Number(top.probability ?? 0) < MIN_AUTO_SAVE_CONFIDENCE) {
    return { ok: false, reason: 'low-confidence' };
  }
  return { ok: true, reason: null };
}

/** Deterministic userPlants doc id for a scan → retries/double clicks are idempotent. */
export function userPlantIdForScan(scanId) {
  return `scan_${scanId}`;
}

/** Stable catalog doc id for a species (used only when no catalog match exists). */
export function catalogIdForSpecies(scientificName, commonName) {
  const base = (scientificName || commonName || 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `species_${base || 'unknown'}`;
}

/** Map the free-text health fields on a saved-plant payload to the garden enum. */
export function toHealthStatus({ healthStatus, anomalies } = {}) {
  const raw = (healthStatus || '').toUpperCase();
  const hasAnomaly = anomalies && anomalies !== 'None';
  if (raw.includes('HEALTHY') && !hasAnomaly) return 'HEALTHY';
  if (raw.includes('SICK')) return 'SICK';
  return 'WARNING';
}

/** First integer in "Every 7-10 days" / "Every 4-6 weeks" → days. */
export function parseFrequencyDays(text = '') {
  if (!text) return null;
  const match = String(text).match(/(\d+)/);
  if (!match) return null;
  const n = parseInt(match[1], 10);
  return /week/i.test(text) ? n * 7 : n;
}

/** Free-text sunlight requirement → short key understood by sunlightLabel(). */
export function inferSunlightKey(text = '') {
  const t = String(text).toLowerCase();
  if (t.includes('indirect')) return 'indirect';
  if (t.includes('partial')) return 'partial';
  if (t.includes('low')) return 'low';
  if (t.includes('shade')) return 'shade';
  if (t.includes('direct') || t.includes('full')) return 'direct';
  return '';
}

/** Gemini analysis → catalog fields. Fields it didn't provide are omitted. */
export function mapAnalysisToCatalogFields(analysis) {
  if (!analysis) return {};
  const fields = {
    description: analysis.overview || undefined,
    sunlight: inferSunlightKey(analysis.sunlightGuide?.requirement) || undefined,
    wateringFrequency: parseFrequencyDays(analysis.wateringGuide?.frequency) ?? undefined,
    fertilizerFrequency: parseFrequencyDays(analysis.fertilizingGuide?.frequency) ?? undefined,
    growthDays: parseFrequencyDays(analysis.growthTimeline?.maturity) ?? undefined,
    pests: Array.isArray(analysis.commonPests) ? analysis.commonPests : undefined,
  };
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
}

/** Only the analysis-derived fields an existing catalog doc is still missing. */
export function missingCatalogFields(existing, analysis) {
  const fresh = mapAnalysisToCatalogFields(analysis);
  return Object.fromEntries(
    Object.entries(fresh).filter(([key]) => {
      const cur = existing?.[key];
      return cur === undefined || cur === null || cur === '' || cur === 0 ||
        (Array.isArray(cur) && cur.length === 0);
    }),
  );
}
