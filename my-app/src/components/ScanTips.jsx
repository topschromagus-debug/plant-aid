// ScanTips — "Problems & tips" for a plant that was just scanned.
// Shown right after a scan (inside the result pop-up and under the
// Quick Scan result). Uses the plant's care guide from the Plant
// Directory when it exists, and auto-selects the problems the AI saw
// in the photo (yellow leaves, dry leaves, wilting, pests...).
import { useEffect, useState } from 'react';
import PlantProblemPanel from '../pages/TipSlider/components/PlantProblemPanel';
import { findPlantByName } from '../pages/PlantDirectory/services/PlantService';

export default function ScanTips({ plantName, scientificName = '', condition = null, userId, userPlantId = null, showTitle = true }) {
  const [catalog, setCatalog] = useState(null);

  // Look up the care guide. Runs again after saving (userPlantId changes),
  // because saving fills in a missing care guide.
  useEffect(() => {
    let alive = true;
    if (!plantName) return undefined;
    findPlantByName(plantName)
      .then((found) => { if (alive) setCatalog(found || null); })
      .catch(() => {});
    return () => { alive = false; };
  }, [plantName, userPlantId]);

  if (!plantName) return null;
  const plant = catalog ? { ...catalog, name: plantName } : { name: plantName, scientificName };

  return (
    <div>
      {showTitle && (
        <p className="text-base font-bold text-black dark:text-white mb-3">Problems & tips for {plantName}</p>
      )}
      <PlantProblemPanel
        plant={plant}
        userId={userId}
        userPlantId={userPlantId}
        detectedIds={condition?.problemIds ?? []}
        photoCondition={condition}
        fromScan
      />
    </div>
  );
}
