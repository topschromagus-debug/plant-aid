// ============================================================
// plantProblems.js
// Symptom-based plant care tips ("Ano ang gagawin ko kapag...").
// Pure data + helpers (no Firebase) so it is fast, works offline,
// and can be unit-tested.
//
// Every tip is tailored to the selected plant using its care guide:
// category, watering interval, sunlight, and its listed pests and
// diseases. The advice follows standard home-gardening practice for
// potted plants in the hot, humid Philippine lowlands.
// ============================================================

// ── Plant profile from catalog data ──────────────────────────
export function plantProfile(plant = {}) {
  const water = Number(plant.wateringFrequency) || 0;
  const cat = String(plant.category || '').toLowerCase();
  const sun = String(plant.sunlight || '').toLowerCase();
  const list = (v) => (Array.isArray(v) ? v.map((x) => String(x).toLowerCase()) : []);
  return {
    name: plant.name || 'your plant',
    water,
    succulent: cat === 'succulents' || water >= 10,
    thirsty: water > 0 && water <= 3,
    sunLover: sun === 'direct',
    shadeLover: sun === 'indirect' || sun === 'low' || sun === 'shade',
    flowering: cat === 'flowering',
    herb: cat === 'herbal',
    foliage: cat === 'foliage' || cat === 'ornamental',
    pests: list(plant.pests),
    diseases: list(plant.diseases),
  };
}

const sunText = { direct: 'full sun (4 to 6 hours of direct sun a day)', partial: 'morning sun and afternoon shade', indirect: 'bright light but no direct sun', low: 'low light', shade: 'shade' };

/** One-line summary of the plant's own care guide. */
export function careGuideLine(plant = {}) {
  const parts = [];
  if (Number(plant.wateringFrequency)) parts.push(`water about every ${plant.wateringFrequency} days`);
  if (plant.sunlight) parts.push(sunText[String(plant.sunlight).toLowerCase()] || plant.sunlight);
  if (Number(plant.fertilizerFrequency)) parts.push(`fertilize about every ${plant.fertilizerFrequency} days`);
  return parts.length ? `${plant.name || 'This plant'}'s care guide: ${parts.join('; ')}.` : '';
}

// ── Categories ───────────────────────────────────────────────
export const HEALTHY_CATEGORY_ID = 'healthy';

export const PROBLEM_CATEGORIES = [
  // Not a symptom: it opens the "Keep it healthy" preventive care instead.
  { id: HEALTHY_CATEGORY_ID, label: 'Looks healthy', tagalog: 'Walang problema' },
  { id: 'color',  label: 'Leaf color',               tagalog: 'Kulay ng dahon' },
  { id: 'damage', label: 'Leaf damage',              tagalog: 'Sira sa dahon' },
  { id: 'wilt',   label: 'Drooping / wilting',       tagalog: 'Nalalanta' },
  { id: 'stem',   label: 'Stem problems',            tagalog: 'Problema sa tangkay' },
  { id: 'growth', label: 'Growth problems',          tagalog: 'Problema sa paglaki' },
  { id: 'pest',   label: 'Bugs & diseases',          tagalog: 'Peste at sakit' },
];

// Helpers for weighting causes by plant profile.
const always = () => 1;

// ── Symptom library ──────────────────────────────────────────
// causes: [{ text, weight(profile) }]  → higher weight = more likely for this plant
// steps:  [string | (profile, plant) => string]
export const PROBLEMS = [
  // ── Leaf color ──
  {
    id: 'yellow-lower', category: 'color',
    title: 'Old leaves at the bottom are turning yellow', tagalog: 'Naninilaw ang mga lumang dahon sa ibaba',
    causes: [
      { text: 'Too much water. The soil stays wet for too long.', weight: (p) => (p.succulent ? 3 : 2) },
      { text: 'The plant is hungry. It has not had fertilizer for a long time.', weight: (p) => (p.thirsty || p.herb ? 2 : 1) },
      { text: 'Normal aging. One or two old leaves turning yellow is okay.', weight: always },
    ],
    steps: [
      'Put your finger into the soil, about 2 to 3 cm deep. If it feels wet, do not water yet.',
      (p) => (p.water ? `Water about every ${p.water} days, and only when the top of the soil is dry.` : 'Water only when the top of the soil is dry.'),
      'Make sure the pot has a hole at the bottom. Throw away water that collects in the plate under the pot.',
      'If the soil is dry and you water on time, give a little fertilizer (half the amount on the label).',
      'Pull off leaves that are fully yellow.',
    ],
    prevent: 'Feel the soil before you water, and fertilize on time.',
  },
  {
    id: 'yellow-all', category: 'color',
    title: 'Many leaves are turning yellow, even new ones', tagalog: 'Sabay-sabay naninilaw pati bagong dahon',
    causes: [
      { text: 'Too much water, or the water cannot drain out of the pot.', weight: (p) => (p.succulent ? 3 : 2) },
      { text: 'A big change, like moving it to a new spot or a new pot.', weight: always },
      { text: 'Rotting roots, if the bottom of the stem is soft or the soil smells bad.', weight: (p) => (p.diseases.some((d) => d.includes('root rot')) ? 2 : 1) },
    ],
    steps: [
      'Stop watering until the soil is dry halfway down the pot.',
      'Gently take the plant out of the pot and look at the roots. Good roots are firm and white or light brown. Bad roots are dark, soft, and smelly.',
      'If you see bad roots, cut them off with clean scissors and plant it again in new, dry soil.',
      'Keep the plant in the same spot for 2 weeks. Do not move it around.',
    ],
    prevent: 'Use a pot with a hole at the bottom and loose soil that dries out.',
  },
  {
    id: 'brown-tips', category: 'color',
    title: 'Leaf tips or edges are brown and dry', tagalog: 'Natutuyo at nagiging brown ang dulo o gilid ng dahon',
    causes: [
      { text: 'Not enough water, or watering only sometimes.', weight: (p) => (p.thirsty ? 3 : 1) },
      { text: 'Too much fertilizer.', weight: always },
      { text: 'Too hot, or too much strong sun in the afternoon.', weight: (p) => (p.shadeLover ? 3 : 1) },
    ],
    steps: [
      (p) => (p.water ? `Water well, until water comes out of the bottom of the pot, about every ${p.water} days.` : 'Water well, until water comes out of the bottom of the pot.'),
      'Once a month, pour a lot of plain water through the soil to wash out extra fertilizer.',
      (p) => (p.shadeLover ? 'Move it away from direct sun. This plant likes bright light but not strong sun.' : 'Give it some shade in the hottest part of the afternoon.'),
      'Cut off only the brown part with clean scissors. Brown tips will not turn green again.',
    ],
    prevent: 'Water on time, use less fertilizer, and avoid strong afternoon sun.',
  },
  {
    id: 'pale', category: 'color',
    title: 'Leaves look pale or faded', tagalog: 'Maputla o kupas ang kulay ng dahon',
    causes: [
      { text: 'Not enough light.', weight: (p) => (p.sunLover ? 3 : 1) },
      { text: 'The plant is hungry. It needs fertilizer.', weight: always },
      { text: 'Too much strong sun, which can bleach the leaves white.', weight: (p) => (p.shadeLover ? 3 : 1) },
    ],
    steps: [
      (p) => (p.sunLover ? 'Move it to a sunny spot with 4 to 6 hours of direct sun a day.' : p.shadeLover ? 'Move it to a bright spot without strong direct sun.' : 'Give it morning sun and some shade in the afternoon.'),
      'Give a little fertilizer (half the amount on the label), then keep to the fertilizing schedule.',
      'Watch the new leaves for 2 to 3 weeks. They should come out greener.',
    ],
    prevent: 'Keep it in the right amount of light and fertilize on time.',
  },
  {
    id: 'dark-mushy', category: 'color',
    title: 'Leaves turn black or soft and mushy', tagalog: 'Nangingitim at lumalambot ang dahon',
    causes: [
      { text: 'Too much water, which makes the plant rot. This often happens to succulents and herbs.', weight: (p) => (p.succulent ? 3 : 2) },
      { text: 'A plant disease that spreads when it is wet and humid.', weight: always },
    ],
    steps: [
      'Stop watering right away.',
      'Cut off all soft, black leaves and stems with clean scissors. Wipe the scissors with alcohol after each cut.',
      'Look at the roots and the bottom of the stem. If they are rotten, keep only the healthy parts and plant them in new, dry soil.',
      (p) => (p.succulent ? 'For succulents, let the cut parts dry for 1 to 2 days before planting. Wait a week before watering.' : 'Put it where air moves freely, and water only when the top of the soil is dry.'),
    ],
    prevent: 'Never let the pot sit in water, and keep the leaves dry when you water.',
  },

  // ── Leaf damage ──
  {
    id: 'dry-crispy', category: 'damage',
    title: 'Leaves are dry and crispy', tagalog: 'Tuyo at malutong ang dahon',
    causes: [
      { text: 'Not enough water. The soil stayed dry for too long.', weight: (p) => (p.thirsty ? 3 : 2) },
      { text: 'Too much hot sun in the afternoon.', weight: (p) => (p.shadeLover ? 3 : 1) },
      { text: 'The pot is too small. The roots fill the pot, so it dries out fast.', weight: always },
      { text: 'Tiny bugs called spider mites. Look for thin webs and small dots on the leaves.', weight: (p) => (p.pests.some((x) => x.includes('spider mite')) ? 2 : 0.5) },
    ],
    steps: [
      'Water slowly until water comes out of the bottom of the pot. If the soil is very dry and the water runs out right away, put the pot in a basin of water for 15 to 20 minutes.',
      (p) => (p.water ? `After that, water about every ${p.water} days. Check first that the top of the soil is dry.` : 'After that, check the soil every 2 to 3 days and water when the top is dry.'),
      (p) => (p.shadeLover ? 'Move it away from direct afternoon sun to a bright, shaded spot.' : 'On hot afternoons, move it to light shade, or water it early in the morning.'),
      'Cut off leaves that are completely dry. They will not turn green again. Leaves that are only partly dry can stay.',
      'Turn a leaf over and look for thin webs or tiny moving dots. If you see them, read the "spider mites" tip.',
      'If roots are coming out of the hole at the bottom, move the plant to a bigger pot.',
    ],
    prevent: 'Water on time, cover the soil with dry leaves or mulch, and avoid strong afternoon sun.',
  },
  {
    id: 'holes', category: 'damage',
    title: 'Leaves have holes or bitten edges', tagalog: 'May butas o kinagat ang dahon',
    causes: [
      { text: 'Caterpillars or beetles are eating the leaves.', weight: (p) => (p.pests.some((x) => /caterpillar|beetle|roller|borer/.test(x)) ? 3 : 1) },
      { text: 'Snails or slugs, especially after rain or at night. Look for shiny trails.', weight: (p) => (p.pests.some((x) => /snail|slug/.test(x)) ? 3 : 1) },
    ],
    steps: [
      'Check the plant early in the morning or at night, also under the leaves. Remove the pests by hand.',
      'For snails and slugs, pick them off and keep the area around the pot clean and dry.',
      'For caterpillars, pick them off. You can also spray the leaves with soapy water (1 teaspoon dish soap in 1 liter of water). Test it on one leaf first.',
      'Cut off leaves that are badly eaten.',
    ],
    prevent: 'Check the leaves once a week. PlantAid gives you a pest-check task for this.',
  },
  {
    id: 'spots', category: 'damage',
    title: 'Brown or black spots on the leaves', tagalog: 'May brown o itim na batik sa dahon',
    causes: [
      { text: 'A leaf disease that spreads in rainy, humid weather when leaves stay wet.', weight: (p) => (p.diseases.some((d) => /spot|blight|blotch|anthracnose/.test(d)) ? 3 : 2) },
      { text: 'Water left on the leaves overnight.', weight: always },
    ],
    steps: [
      'Cut off the leaves with spots and throw them in the trash.',
      'Pour water on the soil, not on the leaves. Water in the morning so the plant dries during the day.',
      'Put a little space between pots so air can move.',
      'In the rainy season (Tag-ulan), move the pot under a roof so the leaves are not always wet.',
      'If the spots keep spreading, ask a plant shop what spray to use.',
    ],
    prevent: 'Keep the leaves dry and let air move around the plant, especially when it rains a lot.',
  },
  {
    id: 'sunburn', category: 'damage',
    title: 'White or brown burned patches on the sunny side', tagalog: 'Napaso ng araw ang dahon',
    causes: [
      { text: 'Sunburn from strong sun, for example after moving it outside suddenly.', weight: (p) => (p.shadeLover ? 3 : 1.5) },
    ],
    steps: [
      (p) => (p.shadeLover ? 'Move it to a bright spot without direct sun. This plant does not like strong sun.' : 'Give it shade in the afternoon for now.'),
      'If you want it in more sun, move it slowly: add one more hour of sun every few days.',
      'Burned patches will not heal. Remove the leaf only if most of it is burned.',
    ],
    prevent: 'Move plants into stronger sun slowly, and give shade at the hottest time of day.',
  },
  {
    id: 'curling', category: 'damage',
    title: 'Leaves are curling', tagalog: 'Kumukulot ang dahon',
    causes: [
      { text: 'Too hot or too much sun. Leaves curl to save water.', weight: always },
      { text: 'Not enough water.', weight: (p) => (p.thirsty ? 2 : 1) },
      { text: 'Small bugs (aphids or thrips) on the new leaves. Check under the leaves.', weight: (p) => (p.pests.some((x) => /aphid|thrip/.test(x)) ? 2.5 : 1) },
    ],
    steps: [
      'Feel the soil and water if the top is dry.',
      'Look under the curled leaves for tiny bugs. If you see them, read the "aphids" tip.',
      'Move the plant away from the hottest afternoon sun.',
    ],
    prevent: 'Water on time and check new leaves for bugs every week.',
  },

  // ── Leaf wilting ──
  {
    id: 'wilt-check', category: 'wilt',
    title: 'Plant is drooping and you are not sure why', tagalog: 'Nalalanta, hindi sigurado ang dahilan',
    causes: [
      { text: 'Thirsty. The soil is dry.', weight: (p) => (p.thirsty ? 3 : 2) },
      { text: 'Too much water hurt the roots, if the soil is still wet.', weight: (p) => (p.succulent ? 3 : 2) },
      { text: 'Too hot today.', weight: always },
    ],
    steps: [
      'First, put your finger into the soil, about 2 to 3 cm deep. This tells you what to do.',
      'If the soil is dry: water slowly until water comes out of the bottom. Keep it out of strong sun until it stands up again.',
      'If the soil is wet: do not water. Check the roots, cut off dark and soft ones, and plant it in new, dry soil.',
      (p) => (p.water ? `After that, water about every ${p.water} days, only when the top of the soil is dry.` : 'After that, water only when the top of the soil is dry.'),
    ],
    prevent: 'Feel the soil before watering, and give shade on very hot afternoons.',
  },
  {
    id: 'wilt-dry', category: 'wilt',
    title: 'Drooping and the soil is dry', tagalog: 'Nalalanta at tuyo ang lupa',
    causes: [
      { text: 'The plant is thirsty.', weight: () => 3 },
      { text: 'The pot is too small, so the soil dries out fast.', weight: always },
    ],
    steps: [
      'Water slowly until water comes out of the bottom. If the soil is very dry, put the pot in a basin of water for 15 to 20 minutes.',
      'Keep it out of strong afternoon sun until it stands up again. This usually takes a few hours to a day.',
      (p) => (p.water ? `After that, water about every ${p.water} days. PlantAid reminds you with a watering task.` : 'After that, check the soil every 2 to 3 days.'),
    ],
    prevent: 'Follow your watering task. On very hot days, check the soil a day early.',
  },
  {
    id: 'wilt-wet', category: 'wilt',
    title: 'Drooping even though the soil is wet', tagalog: 'Nalalanta kahit basa ang lupa',
    causes: [
      { text: 'Too much water rotted the roots, so they cannot drink.', weight: () => 3 },
      { text: 'A plant disease that makes it wilt.', weight: (p) => (p.diseases.some((d) => /wilt/.test(d)) ? 2 : 0.5) },
    ],
    steps: [
      'Do not add more water. It will make it worse.',
      'Take the plant out of the pot and look at the roots. Cut off roots that are dark and soft.',
      'Plant it again in new, dry soil, in a pot with a hole at the bottom.',
      'Keep it in the shade, and water only when the top of the soil is dry.',
      'If the whole bottom of the stem is rotten, cut a healthy piece and grow a new plant from it.',
    ],
    prevent: 'Water only when the top of the soil is dry, and never leave water in the plate under the pot.',
  },
  {
    id: 'wilt-midday', category: 'wilt',
    title: 'Droops at noon but is okay in the evening', tagalog: 'Nalalanta sa tanghali pero bumabalik sa hapon',
    causes: [
      { text: 'It is very hot. The plant loses water faster than it can drink. This is common on hot days.', weight: () => 2 },
    ],
    steps: [
      'Water early in the morning, not at noon.',
      'Give light shade from 11 AM to 3 PM on very hot days.',
      'If it still droops in the evening, feel the soil. Dry means water it. Wet means check the roots.',
    ],
    prevent: 'Water in the morning and give shade in the afternoon during the hot season (Tag-init).',
  },
  {
    id: 'wilt-repot', category: 'wilt',
    title: 'Drooping after you moved it to a new pot', tagalog: 'Nalanta pagkatapos ilipat o i-repot',
    causes: [
      { text: 'The roots were disturbed and need a few days to get used to the new pot.', weight: () => 2 },
    ],
    steps: [
      'Water once after moving it, then wait until the top of the soil is dry.',
      'Keep it in a bright, shaded spot (no direct sun) for about a week.',
      'Do not give fertilizer for 3 to 4 weeks.',
    ],
    prevent: 'Change pots in the cool morning and be gentle with the roots.',
  },

  // ── Stem condition ──
  {
    id: 'stem-rot', category: 'stem',
    title: 'Stem is soft or black near the soil', tagalog: 'Malambot o nangingitim ang puno ng tangkay',
    causes: [
      { text: 'The stem or roots are rotting because the soil stays wet.', weight: (p) => (p.succulent ? 3 : 2) },
    ],
    steps: [
      'Stop watering and take the plant out of the pot.',
      'Cut away all soft, dark parts with clean scissors until you see firm, healthy stem.',
      'Let the cut dry, then plant only the healthy part in new, dry soil.',
      (p) => (p.succulent ? 'For succulents, let the cutting dry for 2 to 3 days before planting. Wait a week before watering.' : 'Give only a little water, and only when the top of the soil is dry.'),
      'Throw away the old soil. Do not use it again.',
    ],
    prevent: 'Use soil that dries out, a pot with a hole, and water only when the soil is dry.',
  },
  {
    id: 'leggy', category: 'stem',
    title: 'Stems are long and thin with few leaves', tagalog: 'Humahaba at numinipis ang tangkay',
    causes: [
      { text: 'Not enough light. The plant stretches to reach the light.', weight: (p) => (p.sunLover ? 3 : 2) },
    ],
    steps: [
      (p) => (p.sunLover ? 'Move it to a spot with 4 to 6 hours of direct sun a day.' : 'Move it closer to a bright window or a brighter spot.'),
      (p) => (p.herb ? 'Pinch off the tips of the stems so it grows bushier. You can cook with the tips.' : 'Cut the long stems back by about one third so it grows fuller.'),
      'Turn the pot every week so all sides get light.',
    ],
    prevent: 'Give it the right amount of light and turn the pot every week.',
  },
  {
    id: 'stem-broken', category: 'stem',
    title: 'Stem is bent or broken', tagalog: 'Baluktot o putol ang tangkay',
    causes: [
      { text: 'Wind, heavy rain, or a weak stem from too little light.', weight: always },
    ],
    steps: [
      'If it is only bent, tie it gently to a small stick.',
      'If it is broken, cut it cleanly below the break. Many plants can grow roots from the cut piece in water or wet soil.',
      'Move the pot to a safe spot when there are strong winds or a typhoon.',
    ],
    prevent: 'Bring pots inside or under a roof before a typhoon.',
  },

  // ── Growth conditions ──
  {
    id: 'slow-growth', category: 'growth',
    title: 'Plant is growing slowly or not at all', tagalog: 'Mabagal o walang bagong tubo',
    causes: [
      { text: 'Not enough light.', weight: (p) => (p.sunLover ? 2.5 : 1.5) },
      { text: 'The plant is hungry. It needs fertilizer.', weight: always },
      { text: 'The pot is too small for the roots.', weight: always },
      { text: 'Some plants just grow slowly.', weight: (p) => (p.succulent ? 2 : 0.5) },
    ],
    steps: [
      'Make sure it gets the light its care guide says.',
      'Give fertilizer on time. PlantAid gives you a fertilizing task.',
      'If roots fill the pot, move it to a pot that is a little bigger, with new soil.',
      (p) => (p.succulent ? 'Succulents grow slowly. If the leaves are firm, it is fine.' : 'Wait 3 to 4 weeks after a change before expecting new leaves.'),
    ],
    prevent: 'Right light, regular fertilizer, and a bigger pot when the roots fill it.',
  },
  {
    id: 'no-flowers', category: 'growth',
    title: 'Leaves are healthy but there are no flowers', tagalog: 'Walang bulaklak',
    causes: [
      { text: 'Not enough sun. Most flowering plants need a few hours of direct sun to bloom.', weight: (p) => (p.flowering ? 3 : 1) },
      { text: 'The wrong fertilizer. Some fertilizers make many leaves but few flowers.', weight: always },
      { text: 'The plant is still young, or it is not its flowering season yet.', weight: always },
    ],
    steps: [
      'Move it to a spot with 4 to 6 hours of direct sun a day.',
      'Use a fertilizer made for flowers (ask for "pang-bulaklak" fertilizer at a plant shop).',
      'Cut off old, dried flowers so the plant makes new ones.',
    ],
    prevent: 'Lots of sun and a flower fertilizer.',
  },
  {
    id: 'small-leaves', category: 'growth',
    title: 'New leaves are small', tagalog: 'Maliit ang mga bagong dahon',
    causes: [
      { text: 'The plant is hungry, or the pot is too small.', weight: always },
      { text: 'Not enough light.', weight: always },
    ],
    steps: [
      'Give a little fertilizer (half the amount on the label).',
      'Check if the roots fill the pot, and move it to a bigger pot if needed.',
      'Give it the light its care guide says.',
    ],
    prevent: 'Fertilize on time and use a bigger pot when the plant outgrows it.',
  },
  {
    id: 'leaning', category: 'growth',
    title: 'Plant is leaning to one side', tagalog: 'Nakahilig sa isang tabi',
    causes: [
      { text: 'It is growing toward the light from one side.', weight: () => 2 },
    ],
    steps: ['Turn the pot a little every week.', 'Move it to a spot where light comes more evenly.'],
    prevent: 'Turn the pot every week.',
  },
  {
    id: 'rootbound', category: 'growth',
    title: 'Roots are coming out of the bottom of the pot', tagalog: 'Lumalabas ang ugat sa butas ng paso',
    causes: [{ text: 'The plant has grown too big for its pot.', weight: () => 2 }],
    steps: [
      'Move it to a pot that is a little bigger (2 to 5 cm wider), with a hole at the bottom and new soil.',
      'Gently loosen roots that go around in circles before planting.',
      'Water once, keep it in a shaded spot for a week, and wait 3 to 4 weeks before giving fertilizer.',
    ],
    prevent: 'Look at the hole under the pot every few months.',
  },

  // ── Pest & disease symptoms ──
  {
    id: 'mealybugs', category: 'pest', match: ['mealybug', 'cochineal'],
    title: 'White, cotton-like spots on stems and leaves', tagalog: 'May puting parang bulak sa tangkay at dahon',
    causes: [{ text: 'Mealybugs. These are small white bugs that suck the plant\'s juice.', weight: () => 3 }],
    steps: [
      'Move the plant away from your other plants.',
      'Wipe off the bugs with a cotton bud dipped in rubbing alcohol.',
      'Spray the whole plant, also under the leaves, with soapy water (1 teaspoon dish soap in 1 liter of water). Test on one leaf first.',
      'Do this again every 5 to 7 days for 3 weeks, because new bugs hatch later.',
    ],
    prevent: 'Check new plants before bringing them home, and look at your plants every week.',
  },
  {
    id: 'spider-mites', category: 'pest', match: ['spider mite', 'mite'],
    title: 'Thin webs and tiny light dots on the leaves', tagalog: 'May maliliit na sapot at batik-batik ang dahon',
    causes: [{ text: 'Spider mites. These are very tiny bugs that like hot, dry weather.', weight: () => 3 }],
    steps: [
      'Spray the leaves, especially under them, with water to wash the bugs off.',
      'Spray with soapy water every 5 to 7 days for 3 weeks.',
      'Put plants close together so the air around them is less dry, and keep them out of very hot, dry spots.',
    ],
    prevent: 'Wash the leaves with water often during the hot season.',
  },
  {
    id: 'aphids', category: 'pest', match: ['aphid'],
    title: 'Small green, black, or brown bugs on new leaves', tagalog: 'May maliliit na insekto sa dulo ng tubo',
    causes: [{ text: 'Aphids. These are soft little bugs that group on new leaves and suck the plant\'s juice.', weight: () => 3 }],
    steps: [
      'Spray them off with water, or gently squash them with your fingers.',
      'Spray with soapy water every 5 to 7 days until they are gone.',
      'Cut off tips that are full of bugs.',
    ],
    prevent: 'Check the new leaves every week. Do not give too much fertilizer.',
  },
  {
    id: 'scale', category: 'pest', match: ['scale'],
    title: 'Small brown or white bumps stuck on stems and leaves', tagalog: 'May maliliit na umbok sa tangkay at dahon',
    causes: [{ text: 'Scale bugs. They hide under a hard shell and stay in one place.', weight: () => 3 }],
    steps: [
      'Scrape them off gently with your fingernail or a soft toothbrush.',
      'Wipe the spot with a cotton bud dipped in rubbing alcohol.',
      'Do this every week for a month. Cut off parts that have too many.',
    ],
    prevent: 'Check stems and under the leaves every week.',
  },
  {
    id: 'whiteflies', category: 'pest', match: ['whitefl', 'thrip'],
    title: 'Tiny white flies fly up when you touch the plant', tagalog: 'May maliliit na puting langaw na lumilipad',
    causes: [{ text: 'Whiteflies or thrips. These are small flying bugs that feed under the leaves.', weight: () => 3 }],
    steps: [
      'Hang a yellow sticky trap near the plant.',
      'Spray under the leaves with soapy water every 5 to 7 days for 3 weeks.',
      'Remove leaves that are badly affected.',
    ],
    prevent: 'Look under the leaves every week.',
  },
  {
    id: 'fungus-gnats', category: 'pest', match: ['gnat'],
    title: 'Small black flies around the soil', tagalog: 'May maliliit na itim na langaw sa lupa',
    causes: [{ text: 'Fungus gnats. They lay eggs in soil that is always wet.', weight: () => 3 }],
    steps: [
      'Let the top 3 to 5 cm of soil dry before watering.',
      'Use a yellow sticky trap to catch the flies.',
      'Remove dead leaves from the top of the soil.',
    ],
    prevent: 'Do not water too much, and keep the top of the soil clean.',
  },
  {
    id: 'powdery', category: 'pest', match: ['powdery mildew', 'downy mildew', 'mildew'],
    title: 'White or gray powder on the leaves', tagalog: 'May puting pulbos sa dahon',
    causes: [{ text: 'Powdery mildew. This is a plant disease that spreads when air does not move and nights are humid.', weight: () => 3 }],
    steps: [
      'Remove the leaves with the most powder.',
      'Put space between pots and move the plant to a brighter spot.',
      'Water the soil, not the leaves, in the morning.',
      'Spray once a week with baking soda water (1 teaspoon baking soda and a few drops of dish soap in 1 liter of water). Test on one leaf first.',
    ],
    prevent: 'Let air move around the plant, water in the morning, and keep the leaves dry.',
  },
  {
    id: 'rust', category: 'pest', match: ['rust'],
    title: 'Orange or brown powdery spots under the leaves', tagalog: 'May kulay kalawang na batik sa ilalim ng dahon',
    causes: [{ text: 'Rust. This is a plant disease that spreads when leaves stay wet.', weight: () => 3 }],
    steps: [
      'Cut off the spotted leaves and throw them in the trash.',
      'Keep the leaves dry. Water the soil in the morning.',
      'If it keeps spreading, ask a plant shop what spray to use.',
    ],
    prevent: 'Keep leaves dry and let air move, especially in the rainy season.',
  },
  {
    id: 'sooty', category: 'pest', match: ['sooty mold'],
    title: 'Leaves are sticky or have a black coating', tagalog: 'Malagkit o may itim na balot ang dahon',
    causes: [{ text: 'Black mold growing on the sticky juice left by small bugs (aphids, mealybugs, scale, or whiteflies).', weight: () => 3 }],
    steps: [
      'Find and remove the bugs first. Look under the leaves and along the stems.',
      'Wipe off the black coating with a damp cloth and soapy water.',
    ],
    prevent: 'Check for small bugs every week and remove them early.',
  },
];

export function problemsByCategory(categoryId) {
  return PROBLEMS.filter((p) => p.category === categoryId);
}

/** Is this pest/disease symptom listed for this plant? */
export function isCommonForPlant(problem, plant) {
  if (!problem?.match) return false;
  const prof = plantProfile(plant);
  const all = [...prof.pests, ...prof.diseases];
  return problem.match.some((m) => all.some((x) => x.includes(m)));
}

/**
 * Tailored advice for one symptom on one plant.
 * Causes are ordered from most to least likely for this plant.
 */
export function getProblemAdvice(problemId, plant = {}) {
  const problem = PROBLEMS.find((p) => p.id === problemId);
  if (!problem) return null;
  const prof = plantProfile(plant);
  const causes = problem.causes
    .map((c) => ({ text: c.text, weight: c.weight(prof) }))
    .filter((c) => c.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map((c) => c.text);
  const steps = problem.steps.map((s) => (typeof s === 'function' ? s(prof, plant) : s)).filter(Boolean);
  return {
    id: problem.id,
    category: problem.category,
    title: problem.title,
    tagalog: problem.tagalog,
    causes,
    steps,
    prevent: problem.prevent,
    careGuide: careGuideLine(plant),
    commonForPlant: isCommonForPlant(problem, plant),
  };
}

/** Pest/disease symptoms that this plant's guide lists, for a "watch out for" list. */
export function commonProblemsForPlant(plant) {
  return PROBLEMS.filter((p) => p.category === 'pest' && isCommonForPlant(p, plant));
}

// ── Leaf & plant condition from a photo (AI visual check) ─────
// The AI is asked to describe what it SEES in the photo using these
// fixed codes, which map to the symptom tips above.
export const CONDITION_CODES = {
  leafColor:  ['normal', 'yellow-lower', 'yellow-all', 'brown-tips', 'pale', 'dark-mushy'],
  leafDamage: ['none', 'dry-crispy', 'holes', 'spots', 'sunburn', 'curling'],
  wilting:    ['none', 'wilting'],
  stem:       ['normal', 'stem-rot', 'leggy', 'stem-broken', 'not-visible'],
  pests:      ['mealybugs', 'spider-mites', 'aphids', 'scale', 'whiteflies', 'fungus-gnats', 'powdery', 'rust', 'sooty'],
};

export const OVERALL_LEVELS = {
  healthy: { label: 'Healthy',                         tone: 'green' },
  mild:    { label: 'A small problem',                 tone: 'amber' },
  serious: { label: 'Needs care soon',                 tone: 'orange' },
  dying:   { label: 'Very sick — it may die. Act now', tone: 'red' },
};

export const URGENT_STEPS = [
  'Feel the soil 2 to 3 cm deep. If it is wet, stop watering. If it is very dry, water slowly until water comes out of the bottom.',
  'Gently take the plant out of the pot. Firm white or light brown roots are good. Cut off roots that are dark, soft, and smelly.',
  'Move the plant to a bright, shaded spot, away from strong afternoon sun.',
  'Cut off dead or rotting leaves and stems with clean scissors.',
  'If only a few healthy stems are left, cut a healthy piece and grow a new plant from it, just in case.',
];

const pick = (v, allowed, fallback) => (allowed.includes(String(v || '').toLowerCase()) ? String(v).toLowerCase() : fallback);

// ── Health assessment states ─────────────────────────────────
// What the photo check concluded. "Healthy" is only ever concluded from
// positive evidence: the AI had to answer every visible-condition field with a
// valid "nothing wrong" code. A missing, empty or unparsable answer is never
// healthy.
export const HEALTH_STATES = Object.freeze({
  HEALTHY_APPEARANCE: 'HEALTHY_APPEARANCE', // visible parts look fine in this photo
  VISIBLE_SYMPTOMS:   'VISIBLE_SYMPTOMS',   // one or more visible problems
  INCONCLUSIVE:       'INCONCLUSIVE',       // could not be judged reliably from this photo
  NOT_ASSESSED:       'NOT_ASSESSED',       // check not run, failed, or no usable answer
});

const isCode = (v, list) => list.includes(String(v ?? '').toLowerCase());

/** Clean the AI's visual check into a safe, predictable shape. */
export function normalizeConditionCheck(raw = {}) {
  raw = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const leafColor  = pick(raw.leafColor, CONDITION_CODES.leafColor, 'normal');
  const leafDamage = pick(raw.leafDamage, CONDITION_CODES.leafDamage, 'none');
  const wilting    = pick(raw.wilting, CONDITION_CODES.wilting, 'none');
  const stem       = pick(raw.stem, CONDITION_CODES.stem, 'not-visible');
  const pests = Array.isArray(raw.pests)
    ? [...new Set(raw.pests.map((p) => String(p).toLowerCase()).filter((p) => CONDITION_CODES.pests.includes(p)))]
    : [];

  const problemIds = [];
  if (leafColor !== 'normal') problemIds.push(leafColor);
  if (leafDamage !== 'none') problemIds.push(leafDamage);
  if (wilting === 'wilting') problemIds.push('wilt-check');
  if (['stem-rot', 'leggy', 'stem-broken'].includes(stem)) problemIds.push(stem);
  problemIds.push(...pests);

  let overall = pick(raw.overall, Object.keys(OVERALL_LEVELS), problemIds.length ? 'mild' : 'healthy');
  if (overall === 'healthy' && problemIds.length) overall = 'mild';

  const observations = Array.isArray(raw.observations)
    ? raw.observations.map((o) => String(o).trim()).filter(Boolean).slice(0, 4)
    : [];
  const summary = typeof raw.summary === 'string' ? raw.summary.trim().slice(0, 300) : '';

  const validProblemIds = problemIds.filter((id) => PROBLEMS.some((p) => p.id === id));

  // Which fields did the AI actually answer (with a valid code)?
  const answered = {
    overall:    isCode(raw.overall, Object.keys(OVERALL_LEVELS)),
    leafColor:  isCode(raw.leafColor, CONDITION_CODES.leafColor),
    leafDamage: isCode(raw.leafDamage, CONDITION_CODES.leafDamage),
    wilting:    isCode(raw.wilting, CONDITION_CODES.wilting),
  };
  const answeredCount = Object.values(answered).filter(Boolean).length + (Array.isArray(raw.pests) ? 1 : 0);

  let assessmentState;
  if (validProblemIds.length > 0 || (answered.overall && overall !== 'healthy')) {
    assessmentState = HEALTH_STATES.VISIBLE_SYMPTOMS;
  } else if (answeredCount === 0) {
    assessmentState = HEALTH_STATES.NOT_ASSESSED; // empty / unusable answer
  } else if (raw.assessable === false) {
    assessmentState = HEALTH_STATES.INCONCLUSIVE; // AI says the photo is too unclear
  } else if (answered.overall && overall === 'healthy' && answered.leafColor && answered.leafDamage && answered.wilting) {
    assessmentState = HEALTH_STATES.HEALTHY_APPEARANCE;
  } else {
    assessmentState = HEALTH_STATES.INCONCLUSIVE; // partial answer: not enough to call it healthy
  }

  return {
    checked: true,
    assessmentState,
    overall,
    label: OVERALL_LEVELS[overall].label,
    tone: OVERALL_LEVELS[overall].tone,
    summary,
    observations,
    leafColor, leafDamage, wilting, stem, pests,
    problemIds: validProblemIds,
  };
}

/**
 * The health state of a photo-check result. Works on old saved results too:
 * a result saved before states existed is only trusted when it listed
 * problems; otherwise it stays NOT_ASSESSED (it cannot be told apart from a
 * default "normal" fill), never "healthy".
 */
export function getHealthState(condition) {
  if (!condition || typeof condition !== 'object') return HEALTH_STATES.NOT_ASSESSED;
  if (Object.values(HEALTH_STATES).includes(condition.assessmentState)) return condition.assessmentState;
  return Array.isArray(condition.problemIds) && condition.problemIds.length
    ? HEALTH_STATES.VISIBLE_SYMPTOMS
    : HEALTH_STATES.NOT_ASSESSED;
}

/**
 * Cross-check a "looks healthy" result against the other evidence of the same
 * scan. A healthy appearance is downgraded to INCONCLUSIVE (never upgraded) when:
 *  - the image-quality check failed (blurry, too dark, too small …), or
 *  - the other health check (Plant.id / Gemini health block) listed conditions
 *    or said the plant is not healthy.
 * @param {object|null} condition
 * @param {{ imageQuality?: {status?:string, failed?:string[]}|null, diseases?: any[], isHealthy?: boolean|null }} ctx
 */
export function reconcileHealthState(condition, ctx = {}) {
  if (!condition || getHealthState(condition) !== HEALTH_STATES.HEALTHY_APPEARANCE) return condition;
  const q = ctx.imageQuality;
  const poorImage = q && (q.status === 'failed' || (Array.isArray(q.failed) && q.failed.length > 0));
  const conflicting = (Array.isArray(ctx.diseases) && ctx.diseases.length > 0) || ctx.isHealthy === false;
  if (!poorImage && !conflicting) return condition;
  return {
    ...condition,
    assessmentState: HEALTH_STATES.INCONCLUSIVE,
    assessmentNote: poorImage ? 'image-quality' : 'conflicting-checks',
  };
}

/** Short text of what was found, for scan results and treatment tasks. */
export function conditionProblemTitles(condition) {
  if (!condition?.problemIds?.length) return [];
  return condition.problemIds
    .map((id) => PROBLEMS.find((p) => p.id === id)?.title)
    .filter(Boolean);
}
