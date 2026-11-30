// Client-side labels for YouTube video topics. The server owns the actual
// search phrases (api/_lib/queryBuilder.js); the client only sends topic keys.

// Plant Tips category -> video topic key
export const TIP_CATEGORY_TOPIC = {
  Watering: 'watering',
  Sunlight: 'sunlight',
  Soil: 'soil',
  Pests: 'pests',
  Fertilizer: 'fertilizer',
  Pruning: 'pruning',
  Temperature: 'temperature',
  General: 'general',
};

// Topic chips on the Plant Detail "Videos" tab
export const PLANT_VIDEO_TOPICS = [
  { key: 'care', label: 'Care' },
  { key: 'watering', label: 'Watering' },
  { key: 'fertilizer', label: 'Fertilizer' },
  { key: 'propagation', label: 'Propagation' },
  { key: 'pests', label: 'Pests' },
];

// Minimum Plant.id probability before Plant Aid names a plant/condition in a video search.
export const MIN_CONFIDENT_PROBABILITY = 0.5;
