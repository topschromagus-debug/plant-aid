import { useEffect, useRef } from 'react';
import { subscribeUserPlants } from '../pages/GardenDashboard/services/GardenService';

/**
 * Subscribe to the signed-in user's plants for the lifetime of a component.
 * `onPlants(plants)` runs on every add / edit / removal (from any device).
 * The latest callback is always used, so callers need not memoise it and the
 * listener is only re-created when the user changes.
 */
export function useLiveUserPlants(userId, onPlants) {
  const cbRef = useRef(onPlants);
  useEffect(() => { cbRef.current = onPlants; });
  useEffect(() => {
    if (!userId) return undefined;
    return subscribeUserPlants(
      userId,
      (plants) => cbRef.current?.(plants),
      (err) => console.warn('Live plant updates unavailable:', err?.message),
    );
  }, [userId]);
}
