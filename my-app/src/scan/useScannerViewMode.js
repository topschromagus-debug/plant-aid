import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../pages/Auth/Service/AuthContext';
import { updateUserSettings } from '../pages/Setting/services/Setting';
import { VIEW_MODES } from '../algorithms/viewport';

const KEY = 'plantaid.scanner.viewMode';

function readLocal() {
  try {
    const v = localStorage.getItem(KEY);
    return VIEW_MODES.includes(v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}

/**
 * The user's camera viewing preference (auto | fit | fill).
 * Stored in the existing per-user `settings` map (so it follows the account)
 * and mirrored in localStorage so it applies instantly, even offline.
 * Fullscreen is deliberately not persisted: browsers only allow it from a tap.
 */
export function useScannerViewMode() {
  const { currentUser, userProfile } = useAuth();
  const uid = currentUser?.uid;
  const [mode, setMode] = useState(readLocal);
  const saved = userProfile?.settings?.scannerViewMode;

  useEffect(() => {
    if (VIEW_MODES.includes(saved)) setMode(saved); // eslint-disable-line react-hooks/set-state-in-effect
  }, [saved]);

  const update = useCallback((next) => {
    if (!VIEW_MODES.includes(next)) return;
    setMode(next);
    try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
    if (uid) updateUserSettings(uid, { scannerViewMode: next }).catch(() => {}); // best effort
  }, [uid]);

  return [mode, update];
}
