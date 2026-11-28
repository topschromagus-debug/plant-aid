// ============================================================
// Plantseeder.js
// Seed logic for the Firestore `plants` collection.
// The plant catalog itself lives in ./data.js (plantsData) —
// this file only handles the Firebase side.
//
// Safe re-seeding — can be run again and again:
//   1. Writes the full plantsData list with deterministic slug
//      IDs (overwrites in place), so a re-run never duplicates and
//      userPlants references (plantId) stay valid.
//   2. Then deletes docs that are no longer in plantsData — but only
//      if every write succeeded, so a failure never empties the list.
//   3. A module-level in-flight guard blocks concurrent runs.
//
// Does NOT run automatically — only called by the Seed button
// on the Plant Directory page.
// ============================================================

import {
  collection,
  doc,
  setDoc,
  getDocs,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';

import { db } from '../../../firebase/firebase';

import { plantsData } from './data';

// ── Helpers ────────────────────────────────────────────────

/** Normalised name used for slug generation: lowercase, trimmed,
 *  trailing asterisks and extra whitespace removed. */
function normalizeName(name = '') {
  return name
    .toLowerCase()
    .trim()
    .replace(/\*+$/, '')
    .replace(/\s+/g, ' ');
}

/** Deterministic Firestore doc ID from a plant name
 *  e.g. "Aloe Vera" -> "aloe-vera" */
function slugify(name = '') {
  return normalizeName(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Firestore caps a write batch at 500 ops — chunk deletions. */
const BATCH_LIMIT = 400;

// ── In-flight guard (blocks double-clicks / re-entry) ──────
let seedInProgress = false;

// ─────────────────────────────────────────────────────────────
// seedPlants
// ─────────────────────────────────────────────────────────────

/**
 * Wipe the `plants` collection and reseed it from ./data.js.
 *
 * @param {object}   [options]
 * @param {Function} [options.onProgress] – (done, total) after each write
 * @returns {Promise<{
 *   alreadyRunning?: boolean,
 *   total: number,
 *   cleared: number,
 *   imported: number,
 *   updated:  number,
 *   skipped:  number,
 *   errors:   string[],
 *   message:  string,
 * }>}
 */
export async function seedPlants({ onProgress } = {}) {
  if (seedInProgress) {
    return {
      alreadyRunning: true,
      total: 0, cleared: 0, imported: 0, updated: 0, skipped: 0, errors: [],
      message: 'Seed already in progress…',
    };
  }

  seedInProgress = true;
  try {
    // ── 0. Sanity check the catalog before touching Firestore ──
    const ids = plantsData.map((p) => slugify(p.name));
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (plantsData.length === 0 || dupes.length > 0 || ids.some((id) => !id)) {
      const message = plantsData.length === 0
        ? 'Seed aborted: data.js is empty.'
        : `Seed aborted: duplicate or empty plant names in data.js (${[...new Set(dupes)].join(', ') || 'empty name'}).`;
      console.error(`[PlantSeeder] ${message}`);
      return {
        total: plantsData.length, cleared: 0, imported: 0, updated: 0, skipped: 0,
        errors: [], message,
      };
    }
    const keepIds = new Set(ids);

    // ── 1. Write the full catalog first (setDoc overwrites by slug) ──
    let imported = 0;
    const errors = [];

    for (let i = 0; i < plantsData.length; i++) {
      const plant = plantsData[i];
      try {
        await setDoc(doc(db, 'plants', ids[i]), {
          ...plant,
          createdAt: Timestamp.now(),
        });
        imported++;
        onProgress?.(i + 1, plantsData.length);
      } catch (err) {
        console.error(`[PlantSeeder] Failed to seed "${plant.name}":`, err);
        errors.push(plant.name);
      }
    }

    // ── 2. Only if EVERYTHING was written, remove plants that are
    //       no longer in the catalog (old vegetables, trees, …).
    //       If any write failed we keep the old docs, so the
    //       directory is never left empty or half-deleted. ──
    let cleared = 0;
    if (errors.length === 0) {
      const snapshot = await getDocs(collection(db, 'plants'));
      const stale = snapshot.docs.filter((d) => !keepIds.has(d.id));
      cleared = stale.length;

      for (let i = 0; i < stale.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        stale.slice(i, i + BATCH_LIMIT).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }

    // ── 3. Result message ──────────────────────────────────
    let message;
    if (errors.length === plantsData.length) {
      message = 'Seed failed for every plant — check Firestore rules and that you are signed in.';
    } else if (errors.length > 0) {
      message = `Seed: wrote ${imported} of ${plantsData.length}, ${errors.length} failed (see console). Old plants were kept.`;
    } else {
      message = `Seed complete: wrote ${imported} of ${plantsData.length}, removed ${cleared} old plants. No duplicates. ✅`;
    }

    console.log(`[PlantSeeder] ${message}`);
    if (errors.length > 0) console.log('[PlantSeeder] Failed:', errors);

    return {
      total: plantsData.length,
      cleared,
      imported,
      updated: 0,
      skipped: 0,
      errors,
      message,
    };
  } finally {
    seedInProgress = false;
  }
}
