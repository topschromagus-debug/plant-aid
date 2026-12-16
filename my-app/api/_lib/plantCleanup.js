// What belongs ONLY to one personal plant, and how it is removed (server side, Admin SDK).
//
// Deleted:   the plant, its tasks, journals, growth logs/observations, photos, scan history
//            (identificationHistory + the scan's plantAnalysis), weather adjustment history and
//            plant-specific notifications.
// Never touched: other plants, shared species/catalog (`plants`), care guides, tips, weather cache,
//            notification settings, push device subscriptions, and notifications that mention
//            several plants (`plantIds`).
//
// Every spec is scoped by the CALLER's uid (taken from the verified token, never from the request),
// so a forged plant id can only ever match the caller's own records.

export const BATCH = 400; // Firestore allows 500 writes per batch

/** @returns {Array<{col:string, filters:Array<[string,string,any]>}>} */
export function cleanupSpecs({ uid, plantId, scanId = null, plantVerified = true }) {
  const own = ['userId', '==', uid];
  const byPlant = ['userPlantId', '==', plantId];
  const specs = [
    { col: 'reminders', filters: [own, byPlant] },
    { col: 'journals', filters: [own, byPlant] },
    { col: 'stageObservations', filters: [own, byPlant] },
    { col: 'plantPhotos', filters: [own, byPlant] },
    { col: 'identificationHistory', filters: [own, byPlant] },
    { col: 'scheduleAdjustments', filters: [own, byPlant] },
    { col: 'notifications', filters: [own, ['plantId', '==', plantId]] },
    { col: 'notifications', filters: [own, byPlant] },
  ];
  // The scan that created this plant (one scan = one plant).
  if (scanId) {
    specs.push({ col: 'plantAnalysis', filters: [own, ['scanId', '==', scanId]] });
    specs.push({ col: 'identificationHistory', filters: [own, ['scanId', '==', scanId]] });
  }
  // Legacy growth logs have no userId: only trusted once the plant itself was verified as the caller's.
  if (plantVerified) specs.push({ col: 'stageLogs', filters: [byPlant] });
  return specs;
}

export const validPlantId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);
