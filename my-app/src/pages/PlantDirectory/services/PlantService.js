// ============================================================
// PlantDirectoryService.js
// Centralised data layer for the Plant Directory screen.
// Mirrors the pattern used in DashboardService – pure async
// functions the UI can call directly or wrap in useEffect /
// custom hooks.
// ============================================================

import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  getDoc,
  addDoc,
  doc,
  Timestamp,
} from 'firebase/firestore';

import { db } from '../../../firebase/firebase';
import { createCareSchedule } from '../../../service/careSchedule';
import { getActiveUserId } from '../../../offline/offlineStore';
import { isPlantActive } from '../../../algorithms/plantLifecycle';
import { archivePlant, restorePlant } from '../../../service/plantLifecycle';


// ─────────────────────────────────────────────────────────────
// 1. PLANTS  (master catalog – read-only from the UI)
// ─────────────────────────────────────────────────────────────

/**
 * Fetch ALL plants from the master catalog.
 *
 * @returns {Promise<PlantDoc[]>}
 *
 * PlantDoc shape (matches Firestore schema):
 * {
 *   id:                 string,
 *   name:               string,
 *   scientificName:     string,
 *   description:        string,
 *   imageUrl:           string,
 *   sunlight:           string,
 *   wateringFrequency:  number,
 *   fertilizerFrequency:number,
 *   growthDays:         number,
 *   pests:              string[],
 *   diseases:           string[],
 *   createdAt:          Timestamp,
 * }
 */
export async function fetchAllPlants() {
  const q = query(
    collection(db, 'plants'),
    orderBy('name', 'asc'),
  );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Fetch a single plant from the master catalog by its ID.
 *
 * @param {string} plantId
 * @returns {Promise<PlantDoc|null>}
 */
export async function fetchPlantById(plantId) {
  const snap = await getDoc(doc(db, 'plants', plantId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}


// ─────────────────────────────────────────────────────────────
// 2. USER PLANTS  (for "Add to Garden" / "Already Added" state)
// ─────────────────────────────────────────────────────────────

/**
 * Fetch all userPlants for a given user.
 * Used to determine which catalog plants are already in the garden.
 *
 * @param {string} userId
 * @returns {Promise<UserPlantDoc[]>}
 *
 * UserPlantDoc shape (matches Firestore schema):
 * {
 *   id:           string,   // userPlantId
 *   userId:       string,
 *   plantId:      string,   // reference back to plants collection
 *   nickname:     string,
 *   plantedDate:  Timestamp,
 *   currentStage: string,
 *   imageUrl:     string,
 *   createdAt:    Timestamp,
 * }
 */
export async function fetchUserPlantsByUser(userId) {
  const q = query(
    collection(db, 'userPlants'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
  );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Build a Set of plantIds (catalog IDs) already in the user's garden.
 * Handy for O(1) "is this plant already added?" checks in the UI.
 *
 * @param {string} userId
 * @returns {Promise<Set<string>>}
 */
export async function fetchAddedPlantIdSet(userId) {
  const userPlants = await fetchUserPlantsByUser(userId);
  return new Set(userPlants.filter(isPlantActive).map((up) => up.plantId)); // archived plants are not "in the garden"
}

/**
 * Find the userPlant document for a specific (userId, plantId) pair.
 * Returns null when the plant is not in the garden yet.
 *
 * @param {string} userId
 * @param {string} plantId
 * @returns {Promise<UserPlantDoc|null>}
 */
export async function findUserPlant(userId, plantId) {
  const q = query(
    collection(db, 'userPlants'),
    where('userId',  '==', userId),
    where('plantId', '==', plantId),
  );

  const snap = await getDocs(q);
  if (snap.empty) return null;
  // Prefer the active copy if the user has the same species twice (one archived, one active).
  const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return docs.find(isPlantActive) ?? docs[0];
}


// ─────────────────────────────────────────────────────────────
// 3. ADD / REMOVE FROM GARDEN
// ─────────────────────────────────────────────────────────────

/**
 * Add a catalog plant to the user's garden (creates a userPlant doc).
 * Uses the plant's catalog imageUrl as the default photo.
 *
 * @param {string}   userId
 * @param {PlantDoc} plant   – full plant document from fetchAllPlants()
 * @returns {Promise<string>} – new userPlantId
 */
export async function addPlantToGarden(userId, plant) {
  const docRef = await addDoc(collection(db, 'userPlants'), {
    userId,
    plantId:      plant.id,
    nickname:     plant.name,
    plantedDate:  Timestamp.now(),
    currentStage: 'Early Growth',
    imageUrl:     plant.imageUrl ?? '',
    createdAt:    Timestamp.now(),
  });

  // The system creates the watering/fertilizing tasks from the care guide.
  await createCareSchedule({
    userId,
    userPlantId:         docRef.id,
    plantName:           plant.name,
    wateringFrequency:   plant.wateringFrequency,
    fertilizerFrequency: plant.fertilizerFrequency,
    pests:               plant.pests,
  });

  return docRef.id;
}

/**
 * Remove a plant from the user's garden by its userPlantId.
 *
 * @param {string} userPlantId
 * @returns {Promise<void>}
 */
export async function removePlantFromGarden(userPlantId) {
  // Not a hard delete any more: the plant is archived (history kept) and its open tasks are cancelled.
  await archivePlant(getActiveUserId(), userPlantId);
}

/**
 * Toggle a plant in/out of the garden.
 * - If the plant is NOT in the garden  → adds it, returns { added: true,  userPlantId }
 * - If the plant IS already in garden  → removes it, returns { added: false, userPlantId }
 *
 * @param {string}   userId
 * @param {PlantDoc} plant
 * @returns {Promise<{ added: boolean, userPlantId: string }>}
 */
export async function togglePlantInGarden(userId, plant) {
  const existing = await findUserPlant(userId, plant.id);

  if (existing && isPlantActive(existing)) {
    await archivePlant(userId, existing.id);
    return { added: false, userPlantId: existing.id };
  }
  if (existing) {
    await restorePlant(userId, existing.id); // adding a plant the user had archived brings it back
    return { added: true, userPlantId: existing.id, restored: true };
  }

  const newId = await addPlantToGarden(userId, plant);
  return { added: true, userPlantId: newId };
}


// ─────────────────────────────────────────────────────────────
// 4. CATEGORY HELPERS  (derived from catalog data – no extra reads)
// ─────────────────────────────────────────────────────────────

/**
 * Map a plant's sunlight field to a human-readable category label.
 * You can expand this lookup as new plants are added to the catalog.
 *
 * @param {string} sunlight  – raw value from Firestore
 * @returns {string}
 */
export function sunlightLabel(sunlight = '') {
  const map = {
    full:     'Full Sun',
    partial:  'Partial Shade',
    indirect: 'Indirect Sun',
    direct:   'Direct Sun',
    low:      'Low Light',
    shade:    'Deep Shade',
  };
  const key = sunlight.toLowerCase().trim();
  return map[key] ?? sunlight;
}

/**
 * Derive a care-level string from wateringFrequency.
 * Thresholds are intentionally simple and easy to tweak.
 *
 * @param {number} wateringFrequency  – days between watering
 * @returns {'Easy Care' | 'Moderate' | 'High Maintenance'}
 */
export function careLevel(wateringFrequency = 7) {
  if (!wateringFrequency || wateringFrequency === 0) return 'Unknown';
  if (wateringFrequency >= 10) return 'Easy Care';
  if (wateringFrequency >= 5)  return 'Moderate';
  return 'High Maintenance';
}
/**
 * Infer a UI category from available plant fields.
 * Prefers an explicit `category` field (present on newly seeded
 * plants); older docs without one fall back to regex guessing.
 * Falls back to 'Other' when nothing matches.
 *
 * @param {PlantDoc} plant
 * @returns {string}
 */
export function inferCategory(plant) {
  if (plant.category) return plant.category;

  const name = (plant.name ?? '').toLowerCase();
  const desc = (plant.description ?? '').toLowerCase();

  if (/basil|mint|oregano|lemongrass|pandan|ginger|turmeric|sambong/.test(name)) return 'Herbal';
  if (/aloe|cactus|succulent|haworthia|sedum|jade/.test(name)) return 'Succulents';
  if (/rose|sunflower|orchid|jasmine|sampaguita|hibiscus|gardenia|marigold|zinnia/.test(name)) return 'Flowering';
  if (/monstera|pothos|fern|palm|philodendron|snake|calathea|rubber/.test(name)) return 'Foliage';
  if (desc.includes('herb')) return 'Herbal';
  if (desc.includes('flower') || desc.includes('bloom')) return 'Flowering';
  return 'Other';
}


// ─────────────────────────────────────────────────────────────
// 5. AGGREGATE – single call that loads everything the directory needs
// ─────────────────────────────────────────────────────────────

export async function loadDirectoryData(userId) {
  const [plants, addedPlantIds] = await Promise.all([
    fetchAllPlants(),
    userId ? fetchAddedPlantIdSet(userId) : Promise.resolve(new Set()),
  ]);

  return { plants, addedPlantIds };
}

export async function findPlantByName(name) {
  const q = query(
    collection(db, 'plants'),
    where('name', '==', name),
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() };
}

export async function addPlantToCatalog(data) {
  const docRef = await addDoc(collection(db, 'plants'), {
    name:                data.name,
    scientificName:      data.scientificName ?? '',
    description:         data.description ?? '',
    imageUrl:            data.imageUrl ?? '',
    sunlight:            data.sunlight ?? '',
    wateringFrequency:   data.wateringFrequency ?? 0,
    fertilizerFrequency: data.fertilizerFrequency ?? 0,
    growthDays:          data.growthDays ?? 0,
    pests:               data.pests ?? [],
    diseases:            data.diseases ?? [],
    createdAt:           Timestamp.now(),
  });
  return docRef.id;
}