// POST /api/plant — permanent plant deletion (server side).
//
//   { action: 'delete', plantId }
//
// Archive and restore are plain, rules-protected Firestore writes made by the browser. Deleting for good
// needs the Admin SDK: some records are create-only for clients (schedule adjustment history), and a large
// cleanup must be retryable. How it stays safe:
//   * the caller is identified from the verified Firebase ID token; the request only names a plant id;
//   * the plant must belong to the caller (403 otherwise, nothing is touched);
//   * the plant is first marked "DELETING" (inactive for every scheduler), then its records are removed in
//     batches scoped to the caller's uid, and the plant document goes LAST;
//   * `complete: true` is returned only after every step succeeded. Any failure returns 500 with
//     `complete: false` and leaves the "DELETING" marker, so the user can simply retry (idempotent).

import { requireUser, readJson, send, methodGuard } from './_lib/http.js';
import { AdminConfigError } from './_lib/firebaseAdmin.js';
import { createAdminStore } from './_lib/store.js';
import { cleanupSpecs, validPlantId, BATCH } from './_lib/plantCleanup.js';

export default async function handler(req, res, deps = {}) {
  if (!methodGuard(req, res, ['POST'])) return;
  const uid = await requireUser(req, res, { limit: 20, bucket: 'plant' });
  if (!uid) return;

  let body;
  try {
    body = await readJson(req, 4_000);
  } catch {
    return send(res, 400, { error: 'invalid_json' });
  }
  if (body?.action !== 'delete' || !validPlantId(body.plantId)) return send(res, 400, { error: 'invalid_request' });
  const plantId = body.plantId;

  try {
    const store = deps.store || createAdminStore();
    const plant = await store.getPlantOwner(plantId);
    if (plant && plant.userId !== uid) return send(res, 403, { error: 'forbidden' }); // someone else's plant: touch nothing

    // 1. inactive everywhere, immediately
    if (plant) await store.markPlantDeleting(plantId);

    // 2. this plant's own records, in batches, scoped to the caller
    const removed = {};
    for (const spec of cleanupSpecs({ uid, plantId, scanId: plant?.scanId || null, plantVerified: Boolean(plant) })) {
      for (;;) {
        const n = await store.deleteWhere(spec.col, spec.filters, BATCH);
        removed[spec.col] = (removed[spec.col] || 0) + n;
        if (n < BATCH) break;
      }
    }

    // 3. the plant itself, last
    if (plant) await store.deletePlant(plantId);
    return send(res, 200, { ok: true, complete: true, removed });
  } catch (err) {
    if (err instanceof AdminConfigError) return send(res, 503, { error: 'admin_not_configured', complete: false });
    console.error('[plant] delete failed:', err?.code || err?.message);
    return send(res, 500, { error: 'delete_failed', complete: false });
  }
}
