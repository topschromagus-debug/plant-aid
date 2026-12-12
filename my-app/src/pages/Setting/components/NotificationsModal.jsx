import React, { useState, useEffect, } from 'react';

import { updateUserSettings,  DEFAULT_SETTINGS} from '../services/Setting';
import { MdNotifications,MdNotificationsOff, MdErrorOutline,} from 'react-icons/md';
import {Modal} from './index'
import NotificationSoundSetting from './NotificationSoundSetting';
import { notificationSound } from '../../../service/notificationSound';
import { getPushStatus, enablePush, disablePush, sendTestPush, hasLocalToken } from '../../../service/pushClient';

export default function NotificationsModal({ isOpen, onClose, settings, uid, onSettingsSaved }) {
  const [toggles,  setToggles]  = useState({ ...DEFAULT_SETTINGS });
  const [saving,   setSaving]   = useState(null);
  const [error,    setError]    = useState(null);
  const [push,     setPush]     = useState({ state: 'checking' });
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg,  setPushMsg]  = useState(null); // { ok, text }

  useEffect(() => {
    if (settings) setToggles({ ...DEFAULT_SETTINGS, ...settings });
  }, [settings, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let alive = true;
    getPushStatus().then((st) => { if (alive) setPush(st); });
    return () => { alive = false; };
  }, [isOpen]);

  const registered = hasLocalToken(uid);

  const onEnablePush = async () => {
    setPushBusy(true);
    setPushMsg(null);
    const r = await enablePush(uid);
    setPush(await getPushStatus());
    setPushMsg({ ok: r.ok, text: r.message });
    setPushBusy(false);
  };
  const onDisablePush = async () => {
    setPushBusy(true);
    await disablePush();
    setPushMsg({ ok: true, text: 'This device will no longer receive push notifications.' });
    setPushBusy(false);
  };
  const onTestPush = async () => {
    setPushBusy(true);
    const r = await sendTestPush().catch(() => ({ ok: false, message: 'The test could not be sent.' }));
    setPushMsg({ ok: r.ok, text: r.message });
    setPushBusy(false);
  };

  const handleToggle = async (key) => {
    const newVal = !toggles[key];
    const isSound = key === 'notificationSoundEnabled';
    setToggles((prev) => ({ ...prev, [key]: newVal }));
    if (isSound) {
      notificationSound.setEnabled(newVal); // applies immediately; turning it off also stops any playing sound
      if (newVal) notificationSound.play({ force: true }); // this tap is the user gesture that unlocks audio, and confirms the choice
    }
    setSaving(key);
    setError(null);
    try {
      await updateUserSettings(uid, { [key]: newVal });
      onSettingsSaved({ ...toggles, [key]: newVal });
    } catch (err) {
      console.error('Settings save error:', err);
      setToggles((prev) => ({ ...prev, [key]: !newVal }));
      if (isSound) notificationSound.setEnabled(!newVal);
      setError('Could not save setting. Please try again.');
    } finally {
      setSaving(null);
    }
  };

  const rows = [
    { key: 'pushNotifications', label: 'Push Notifications', desc: 'Master switch for all push alerts' },
    { key: 'wateringReminders', label: 'Plant care reminders', desc: 'When a watering or care task is due' },
    { key: 'overdueReminders',  label: 'Overdue tasks',      desc: 'A task is a day or more late'    },
    { key: 'weatherAdjustments', label: 'Weather schedule changes', desc: 'Rain moved or postponed a task' },
    { key: 'weatherAlerts',     label: 'Severe weather alerts', desc: 'Heavy rain, strong wind, extreme heat' },
    { key: 'weeklyDigest',      label: 'Weekly Digest',      desc: 'Summary of your garden activity' },
    { key: 'diseaseAlerts',     label: 'Plant health alerts', desc: 'A scan found a possible problem' },
    { key: 'progressReminders', label: 'Progress scan reminders', desc: 'Time for a follow-up photo'  },
    { key: 'communityUpdates',  label: 'Community Updates',  desc: 'New tips and community posts'    },
    { key: 'autoSaveScans',     label: 'Auto-save scans',    desc: 'Add every scanned plant to My Collection' },
  ];

  const pushHelp = {
    checking: 'Checking this device…',
    unsupported: push.reason,
    needs_install: push.reason,
    not_configured: push.reason,
    denied: 'Notifications are blocked for PlantAid on this device. Allow them in your browser or phone settings, then come back.',
    default: 'Not enabled on this device yet.',
    granted: registered ? 'Enabled on this device.' : 'Permission is on, but this device is not registered yet.',
  }[push.state];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Notifications & Automation">
      <div className="space-y-0 pb-2">
        <div className="mb-3 rounded-2xl border border-[#c8c5ca]/40 bg-[#f4f2fd] p-3">
          <p className="text-sm font-semibold text-black">Push on this device</p>
          <p className="mt-0.5 text-xs text-[#47464a]" role="status">{pushHelp}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {push.state !== 'unsupported' && push.state !== 'needs_install' && push.state !== 'not_configured' && push.state !== 'denied' && push.state !== 'checking' && (
              registered && push.state === 'granted' ? (
                <>
                  <button onClick={onTestPush} disabled={pushBusy} className="rounded-xl bg-[#1b6b51] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">Send test notification</button>
                  <button onClick={onDisablePush} disabled={pushBusy} className="rounded-xl border border-[#c8c5ca] px-3 py-1.5 text-xs font-semibold text-[#47464a] disabled:opacity-50">Turn off on this device</button>
                </>
              ) : (
                <button onClick={onEnablePush} disabled={pushBusy} className="rounded-xl bg-[#1b6b51] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">Enable push on this device</button>
              )
            )}
          </div>
          {pushMsg && <p className={`mt-2 text-xs ${pushMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{pushMsg.text}</p>}
          <p className="mt-2 text-[10px] text-[#47464a]/70">Weather checks run on our server using your saved location, rounded to about 1 km. Push delivery depends on your device and network and cannot be guaranteed.</p>
        </div>
        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-100 text-red-600 text-xs rounded-xl px-3 py-2 mb-3">
            <MdErrorOutline className="flex-shrink-0" /> {error}
          </div>
        )}
        <NotificationSoundSetting
          enabled={toggles.notificationSoundEnabled !== false}
          saving={saving === 'notificationSoundEnabled'}
          disabled={saving !== null}
          onToggle={() => handleToggle('notificationSoundEnabled')}
        />
        {rows.map(({ key, label, desc }, i) => (
          <React.Fragment key={key}>
            <div className="flex items-center justify-between py-3 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${toggles[key] ? 'bg-[#a6f2d1]' : 'bg-[#f4f2fd]'}`}>
                  {saving === key
                    ? <span className="w-3.5 h-3.5 border-2 border-[#1b6b51]/40 border-t-[#1b6b51] rounded-full animate-spin" />
                    : toggles[key]
                      ? <MdNotifications    className="text-[#1b6b51] text-base" />
                      : <MdNotificationsOff className="text-[#47464a]/40 text-base" />
                  }
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-black truncate">{label}</p>
                  <p className="text-[10px] text-[#47464a]/60">{desc}</p>
                </div>
              </div>

              {/* Toggle switch */}
              <button
                onClick={() => handleToggle(key)}
                disabled={saving !== null}
                aria-label={`Toggle ${label}`}
                className={`relative w-11 h-6 rounded-full transition-colors duration-200 flex-shrink-0 disabled:opacity-60 ${toggles[key] ? 'bg-[#1b6b51]' : 'bg-[#c8c5ca]'}`}
              >
                <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all duration-200 ${toggles[key] ? 'left-5' : 'left-0.5'}`} />
              </button>
            </div>
            {i < rows.length - 1 && <div className="h-px bg-[#c8c5ca]/20" />}
          </React.Fragment>
        ))}
      </div>
    </Modal>
  );
}
