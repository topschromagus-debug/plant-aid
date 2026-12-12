// usePhoneReminders — notifies the phone when a care task becomes due.
// Checks right away, whenever the reminders change, every minute, and when
// the user comes back to the app.
import { useEffect, useRef } from 'react';
import { notifyDueReminders, phoneNotifyPermission } from '../service/phoneNotify';
import { hasLocalToken } from '../service/pushClient';
import { notificationHub } from '../service/notificationHub';

// When this device is registered for server push, the scheduled server run is
// the single source of due-task notifications. Keeping the local timer too
// would show every reminder twice, so it is only the fallback for devices
// that are NOT registered for push.
const serverPushActive = (uid) => phoneNotifyPermission() === 'granted' && hasLocalToken(uid);

const CHECK_EVERY_MS = 60 * 1000;

export default function usePhoneReminders(userId, reminders) {
  const latest = useRef(reminders);
  useEffect(() => { latest.current = reminders; }, [reminders]);

  useEffect(() => {
    if (!userId) return undefined;
    const check = () => {
      if (!serverPushActive(userId)) notifyDueReminders(latest.current || [], userId);
      // In-app sound for tasks that become due while PlantAid is open (deduped against server pushes by the hub).
      notificationHub.handleDueReminders(latest.current || []).catch(() => {});
    };
    check();
    const id = setInterval(check, CHECK_EVERY_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [userId]);

  useEffect(() => {
    if (userId && !serverPushActive(userId)) notifyDueReminders(reminders || [], userId);
    if (userId) notificationHub.handleDueReminders(reminders || []).catch(() => {});
  }, [userId, reminders]);
}
