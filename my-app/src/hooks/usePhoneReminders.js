// usePhoneReminders — notifies the phone when a care task becomes due.
// Checks right away, whenever the reminders change, every minute, and when
// the user comes back to the app.
import { useEffect, useRef } from 'react';
import { notifyDueReminders } from '../service/phoneNotify';

const CHECK_EVERY_MS = 60 * 1000;

export default function usePhoneReminders(userId, reminders) {
  const latest = useRef(reminders);
  useEffect(() => { latest.current = reminders; }, [reminders]);

  useEffect(() => {
    if (!userId) return undefined;
    const check = () => { notifyDueReminders(latest.current || [], userId); };
    check();
    const id = setInterval(check, CHECK_EVERY_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [userId]);

  useEffect(() => {
    if (userId) notifyDueReminders(reminders || [], userId);
  }, [userId, reminders]);
}
