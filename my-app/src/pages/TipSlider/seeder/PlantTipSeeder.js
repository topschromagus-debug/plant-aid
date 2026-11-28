// ============================================================
// PlantTipSeeder.js
// Seeds the `plantTips` Firestore collection from ./data.js.
//
// Safe to run again and again:
//   1. Each tip uses its slug as the doc ID, so re-running updates
//      the text in place (no duplicates). Existing view counts and
//      createdAt are kept.
//   2. After every tip is written, tips that are no longer in
//      data.js (e.g. the old long-winded ones) are deleted.
//      If any write failed, nothing is deleted.
//
// Does NOT run automatically.
// ============================================================

import {
  collection,
  doc,
  setDoc,
  getDocs,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';

import { db } from '../../../firebase/firebase';
import { tipsData } from './data';

const TIPS_COLLECTION = 'plantTips';
const BATCH_LIMIT = 400;

let seedInProgress = false;

/**
 * Seeds / refreshes the plantTips collection from local data.js.
 *
 * @returns {Promise<string>}  – human-readable status message
 */
export async function seedPlantTips() {
  if (seedInProgress) return 'Seed already in progress…';

  seedInProgress = true;
  try {
    // 0. Sanity check the data before touching Firestore
    const slugs = tipsData.map((t) => t.slug);
    const dupes = slugs.filter((s, i) => !s || slugs.indexOf(s) !== i);
    if (tipsData.length === 0 || dupes.length > 0) {
      const message = 'Seed aborted: tips data is empty or has missing/duplicate slugs.';
      console.error(`[PlantTipsSeeder] ${message}`);
      return message;
    }
    const keep = new Set(slugs);

    // 1. Upsert every tip
    const existing = await getDocs(collection(db, TIPS_COLLECTION));
    const existingIds = new Set(existing.docs.map((d) => d.id));

    let seeded = 0;
    const errors = [];

    for (const tip of tipsData) {
      const fields = {
        title:         tip.title         ?? '',
        slug:          tip.slug,
        summary:       tip.summary       ?? '',
        content:       tip.content       ?? '',
        category:      tip.category      ?? 'General',
        difficulty:    tip.difficulty    ?? 'Beginner',
        imageUrl:      tip.imageUrl      ?? '',
        tags:          tip.tags          ?? [],
        relatedPlants: tip.relatedPlants ?? [],
        featured:      tip.featured      ?? false,
      };
      try {
        const ref = doc(db, TIPS_COLLECTION, tip.slug);
        if (existingIds.has(tip.slug)) {
          // keep views + createdAt of tips that already exist
          await setDoc(ref, fields, { merge: true });
        } else {
          await setDoc(ref, { ...fields, views: tip.views ?? 0, createdAt: serverTimestamp() });
        }
        seeded++;
      } catch (err) {
        console.error(`[PlantTipsSeeder] Failed to seed "${tip.title}":`, err);
        errors.push(tip.title);
      }
    }

    // 2. Remove old tips that are not in data.js anymore
    let removed = 0;
    if (errors.length === 0) {
      const stale = existing.docs.filter((d) => !keep.has(d.id));
      removed = stale.length;
      for (let i = 0; i < stale.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        stale.slice(i, i + BATCH_LIMIT).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }

    const message = errors.length > 0
      ? `Seeded ${seeded}/${tipsData.length} tips. Failed: ${errors.join(', ')}. Old tips were kept.`
      : `Seeded ${seeded} tips, removed ${removed} old tips. ✅`;

    console.log(`[PlantTipsSeeder] ${message}`);
    return message;
  } finally {
    seedInProgress = false;
  }
}
