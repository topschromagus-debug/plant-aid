// Test-only: the real PlantProblemPanel in the real ThemeProvider. No Firebase calls are made
// (nothing here signs in or saves). ?case=healthy|symptoms|inconclusive|notassessed|plain|unknown
import '../../src/index.css';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '../../src/context/ThemeContext.jsx';
import PlantProblemPanel from '../../src/pages/TipSlider/components/PlantProblemPanel.jsx';
import { normalizeConditionCheck } from '../../src/service/plantProblems.js';

const q = new URLSearchParams(location.search);
const HEALTHY = { overall: 'healthy', leafColor: 'normal', leafDamage: 'none', wilting: 'none', stem: 'normal', pests: [], assessable: true };
const AREC = {
  id: 'p1', name: 'Areca Palm Dypsis lutescens Golden Cane Butterfly Palm', category: 'foliage', sunlight: 'partial',
  wateringFrequency: 4, fertilizerFrequency: 30, pests: ['spider mites', 'mealybugs'], diseases: ['leaf spot'],
};

const cases = {
  healthy:      { plant: AREC, condition: normalizeConditionCheck(HEALTHY), fromScan: true },
  symptoms:     { plant: AREC, condition: normalizeConditionCheck({ ...HEALTHY, overall: 'mild', leafColor: 'yellow-lower' }), fromScan: true },
  inconclusive: { plant: AREC, condition: normalizeConditionCheck({ ...HEALTHY, assessable: false }), fromScan: true },
  notassessed:  { plant: AREC, condition: null, fromScan: true },
  plain:        { plant: AREC, condition: null, fromScan: false },
  saved:        { plant: AREC, condition: null, fromScan: false, latestHealth: { state: 'HEALTHY_APPEARANCE' } },
  unknown:      { plant: { name: 'Mystery Rose' }, condition: normalizeConditionCheck(HEALTHY), fromScan: true },
};
const c = cases[q.get('case') || 'healthy'];

createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <div className="px-4 py-6 bg-[#fbf8ff] dark:bg-zinc-950 min-h-screen">
      <PlantProblemPanel
        plant={c.plant}
        userId={null}
        userPlantId={q.get('garden') ? 'up1' : null}
        detectedIds={c.condition?.problemIds ?? []}
        photoCondition={c.condition}
        fromScan={c.fromScan}
        latestHealth={c.latestHealth ?? null}
        weatherNote={q.get('rain') ? 'Rain is expected today. Your outdoor watering task was moved to tomorrow.' : ''}
      />
    </div>
  </ThemeProvider>,
);
