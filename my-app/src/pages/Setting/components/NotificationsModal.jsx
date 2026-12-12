import React, { useState, useEffect, } from 'react';

import { updateUserSettings,  DEFAULT_SETTINGS} from '../services/Setting';
import { MdNotifications,MdNotificationsOff, MdErrorOutline,} from 'react-icons/md';
import {Modal} from './index'
import NotificationSoundSetting from './NotificationSoundSetting';
import { notificationSound } from '../../../service/notificationSound';
import PushPanel from './PushPanel';
import { getServerPushStatus } from '../../../service/pushClient';
import { CHECK_INTERVAL_OPTIONS, DEFAULT_CHECK_MINUTES } from '../../../algorithms/weatherScheduling';

export default function NotificationsModal({ isOpen, onClose, settings, uid, onSettingsSaved }) {
  const [toggles,  setToggles]  = useState({ ...DEFAULT_SETTINGS });
  const [saving,   setSaving]   = useState(null);
  const [error,    setError]    = useState(null);
  const [schedulerMin, setSchedulerMin] = useState(null); // how often the server scheduler really runs (null = unknown)
  useEffect(() => {
    if (settings) setToggles({ ...DEFAULT_SETTINGS, ...settings });
  }, [settings, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let alive = true;
    getServerPushStatus().then((s) => { if (alive && s?.schedulerMinutes) setSchedulerMin(s.schedulerMinutes); });
    return () => { alive = false; };
  }, [isOpen]);

  const handleInterval = async (value) => {
    const minutes = Number(value);
    const previous = toggles.weatherCheckMinutes;
    setToggles((prev) => ({ ...prev, weatherCheckMinutes: minutes }));
    setSaving('weatherCheckMinutes');
    setError(null);
    try {
      await updateUserSettings(uid, { weatherCheckMinutes: minutes });
      onSettingsSaved({ ...toggles, weatherCheckMinutes: minutes });
    } catch (err) {
      console.error('Settings save error:', err);
      setToggles((prev) => ({ ...prev, weatherCheckMinutes: previous }));
      setError('Could not save setting. Please try again.');
    } finally {
      setSaving(null);
    }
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
    { key: 'weatherAlerts',     label: 'Severe weather alerts', desc: 'Storms, heavy rain, strong wind, cold' },
    { key: 'heatAlerts',        label: 'Heat & dry weather',   desc: 'Hot, dry or very sunny days' },
    { key: 'humidityAlerts',    label: 'Humidity alerts',      desc: 'Very dry or very humid air' },
    { key: 'dailyWeatherSummary', label: 'Daily weather-care summary', desc: 'One morning note, only when there is something to do' },
    { key: 'weeklyDigest',      label: 'Weekly Digest',      desc: 'Summary of your garden activity' },
    { key: 'diseaseAlerts',     label: 'Plant health alerts', desc: 'A scan found a possible problem' },
    { key: 'progressReminders', label: 'Progress scan reminders', desc: 'Time for a follow-up photo'  },
    { key: 'communityUpdates',  label: 'Community Updates',  desc: 'New tips and community posts'    },
    { key: 'autoSaveScans',     label: 'Auto-save scans',    desc: 'Add every scanned plant to My Collection' },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Notifications & Automation">
      <div className="space-y-0 pb-2">
        <PushPanel uid={uid} />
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
        <div className="py-3">
          <label htmlFor="weather-check-minutes" className="text-sm font-semibold text-black">Weather check frequency</label>
          <p className="text-[10px] text-[#47464a]/60">How often PlantAid checks the weather and your care tasks in the background, even when the app is closed.</p>
          <select
            id="weather-check-minutes"
            value={toggles.weatherCheckMinutes || DEFAULT_CHECK_MINUTES}
            onChange={(e) => handleInterval(e.target.value)}
            disabled={saving !== null}
            className="mt-1.5 w-full max-w-xs rounded-xl border border-[#c8c5ca] bg-white px-3 py-2 text-sm text-black disabled:opacity-60"
          >
            {CHECK_INTERVAL_OPTIONS.map((m) => <option key={m} value={m}>{m < 60 ? `Every ${m} minutes` : 'Every hour'}</option>)}
          </select>
          {schedulerMin != null && (toggles.weatherCheckMinutes || DEFAULT_CHECK_MINUTES) < schedulerMin && (
            <p className="mt-1.5 text-[11px] text-amber-700">The server scheduler currently runs every {schedulerMin} minutes, so checks cannot happen faster than that until the scheduler is made faster.</p>
          )}
          <p className="mt-1 text-[10px] text-[#47464a]/60">Shorter intervals notice weather changes sooner but use more of the free server quota.</p>
        </div>
        <div className="h-px bg-[#c8c5ca]/20" />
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
