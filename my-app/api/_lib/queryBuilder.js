// Validates request params and builds YouTube search queries SERVER-SIDE.
// The client never sends raw search text: topics are whitelisted and free-text
// fields (plant / scientific name / condition) are sanitized and length-capped,
// so the endpoint cannot be used as a general-purpose YouTube search.

// en/fil: standalone topic query. plant/plantFil: suffix appended to a plant name.
export const TOPICS = {
  general:     { en: 'gardening tips for beginners tropical home garden', fil: 'gardening tips para sa mga baguhan Philippines', plant: 'growing guide', plantFil: 'paano magtanim' },
  beginners:   { en: 'gardening for beginners tropical backyard', fil: 'gardening para sa baguhan Philippines', plant: 'for beginners', plantFil: 'para sa baguhan' },
  watering:    { en: 'how to water plants properly tropical', fil: 'tamang pagdidilig ng halaman', plant: 'watering guide', plantFil: 'pagdidilig' },
  sunlight:    { en: 'sunlight needs of garden plants tropical', fil: 'sikat ng araw sa halaman Philippines', plant: 'sunlight needs', plantFil: 'sikat ng araw' },
  soil:        { en: 'soil preparation for garden plants potting mix', fil: 'paghahanda ng lupa para sa halaman', plant: 'soil and potting mix', plantFil: 'lupa' },
  composting:  { en: 'composting at home for beginners', fil: 'paano mag compost sa bahay', plant: 'compost', plantFil: 'compost' },
  organic:     { en: 'organic gardening tropical home garden', fil: 'organic gardening Philippines', plant: 'organic growing', plantFil: 'organic' },
  container:   { en: 'container gardening pots small space tropical', fil: 'pagtatanim sa paso maliit na espasyo', plant: 'in pots', plantFil: 'sa paso' },
  indoor:      { en: 'indoor plant care for beginners', fil: 'pag-aalaga ng indoor plants', plant: 'indoor care', plantFil: 'indoor' },
  propagation: { en: 'plant propagation cuttings tutorial', fil: 'paano magparami ng halaman cuttings', plant: 'propagation tutorial', plantFil: 'pagpaparami' },
  fertilizer:  { en: 'fertilizing garden plants guide', fil: 'tamang pag-abono ng halaman', plant: 'fertilizer guide', plantFil: 'abono' },
  pests:       { en: 'natural pest prevention for garden plants', fil: 'paano puksain ang peste sa halaman', plant: 'pest prevention', plantFil: 'peste' },
  pruning:     { en: 'pruning techniques for garden plants', fil: 'tamang pagputol ng halaman pruning', plant: 'pruning', plantFil: 'pruning' },
  vegetable:   { en: 'vegetable gardening tropical backyard', fil: 'pagtatanim ng gulay sa bakuran', plant: 'vegetable growing', plantFil: 'pagtatanim' },
  seed:        { en: 'seed germination tips for beginners', fil: 'paano mag-germinate ng buto', plant: 'seed germination', plantFil: 'buto' },
  tropical:    { en: 'tropical gardening Philippines rainy and dry season', fil: 'gardening tag-ulan at tag-init Philippines', plant: 'tropical climate care', plantFil: 'tag-ulan tag-init' },
  temperature: { en: 'heat and temperature stress in garden plants tropical', fil: 'init at tag-init na epekto sa halaman', plant: 'heat and temperature', plantFil: 'init' },
  care:        { en: 'plant care basics tropical', fil: 'pag-aalaga ng halaman', plant: 'care guide', plantFil: 'pag-aalaga' },
  diseases:    { en: 'common plant diseases and how to prevent them', fil: 'sakit ng halaman at paano maiwasan', plant: 'diseases', plantFil: 'sakit' },
};

export const TYPES = ['topic', 'plant', 'disease'];
export const LANGS = ['en', 'fil'];
const MAX_FIELD = 60;
const MAX_QUERY = 150;

export function normalizeText(value, max = MAX_FIELD) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\s'.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

export function isValidVideoId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id);
}

/**
 * @param {Record<string,string>} raw
 * @returns {{ok:true,value:object}|{ok:false}}
 */
export function parseRequest(raw = {}) {
  const type = typeof raw.type === 'string' ? raw.type : '';
  if (!TYPES.includes(type)) return { ok: false };

  const lang = raw.lang === undefined || raw.lang === '' ? 'en' : raw.lang;
  if (!LANGS.includes(lang)) return { ok: false };

  let topic = typeof raw.topic === 'string' ? raw.topic.toLowerCase() : '';
  if (topic && !Object.prototype.hasOwnProperty.call(TOPICS, topic)) return { ok: false };

  const plant = normalizeText(raw.plant);
  const sci = normalizeText(raw.sci);
  const condition = normalizeText(raw.condition);

  if (type === 'topic') {
    if (!topic) return { ok: false };
    return { ok: true, value: { type, topic, lang, plant: '', sci: '', condition: '' } };
  }
  if (plant.length < 2) return { ok: false };
  if (type === 'plant') {
    topic = topic || 'care';
    return { ok: true, value: { type, topic, lang, plant, sci, condition: '' } };
  }
  // disease
  if (condition.length < 2) return { ok: false };
  return { ok: true, value: { type, topic: '', lang, plant, sci, condition } };
}

function plantLabel(plant, sci) {
  if (sci && sci.toLowerCase() !== plant.toLowerCase()) return `${plant} ${sci}`;
  return plant;
}

export function buildQuery({ type, topic, lang, plant, sci, condition }) {
  let q;
  if (type === 'topic') {
    q = TOPICS[topic][lang];
  } else if (type === 'plant') {
    const t = TOPICS[topic];
    q = `${plantLabel(plant, sci)} ${lang === 'fil' ? t.plantFil : t.plant}`;
    q += lang === 'fil' ? ' Philippines' : ' tropical';
  } else {
    q = `${plantLabel(plant, sci)} ${condition} ` +
      (lang === 'fil' ? 'paano gamutin at maiwasan plant' : 'plant disease how to manage and prevent');
  }
  return q.slice(0, MAX_QUERY).trim();
}

export function cacheKey(v) {
  return [v.type, v.topic, v.lang, v.plant, v.sci, v.condition]
    .map((p) => String(p).toLowerCase())
    .join('|');
}
