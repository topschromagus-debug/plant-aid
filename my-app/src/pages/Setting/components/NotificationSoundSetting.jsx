import { useSyncExternalStore } from 'react';
import { MdVolumeUp, MdVolumeOff, MdPlayArrow, MdGraphicEq, MdInfoOutline } from 'react-icons/md';
import { notificationSound } from '../../../service/notificationSound';

// "Notification Sound" preference + Preview. The on/off value and saving live in the parent
// (NotificationsModal.handleToggle -> users/{uid}.settings.notificationSoundEnabled); playback is the shared sound service.
export default function NotificationSoundSetting({ enabled, saving, disabled, onToggle }) {
  const snd = useSyncExternalStore(notificationSound.subscribe, notificationSound.getState, notificationSound.getState);

  const preview = () => {
    // Explicit user action: allowed even while automatic sounds are off. Never stacks (busy => let it finish).
    notificationSound.play({ force: true });
  };

  let hint = null;
  if (snd.unavailable) hint = { tone: 'error', text: "The sound file couldn't be played on this device. Notifications still arrive normally." };
  else if (snd.blocked) hint = { tone: 'warn', text: 'Your browser blocked sound until you interact with the page. Tap Preview sound once to allow it.' };

  return (
    <div className="mb-3 rounded-2xl border border-[#c8c5ca]/40 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl transition-colors ${enabled ? 'bg-[#a6f2d1]' : 'bg-[#f4f2fd]'}`}>
            {saving
              ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#1b6b51]/40 border-t-[#1b6b51] motion-reduce:animate-none" aria-hidden="true" />
              : enabled
                ? <MdVolumeUp className="text-base text-[#1b6b51]" aria-hidden="true" />
                : <MdVolumeOff className="text-base text-[#47464a]" aria-hidden="true" />}
          </div>
          <div className="min-w-0">
            <p id="notif-sound-label" className="text-sm font-semibold text-black">Notification Sound</p>
            <p id="notif-sound-desc" className="text-xs text-[#47464a]">Play a sound when new notifications arrive while PlantAid is open.</p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby="notif-sound-label"
          aria-describedby="notif-sound-desc"
          onClick={onToggle}
          disabled={disabled}
          className={`relative h-6 w-11 flex-shrink-0 rounded-full transition-colors duration-200 disabled:opacity-60 ${enabled ? 'bg-[#1b6b51]' : 'bg-[#c8c5ca]'}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-200 ${enabled ? 'left-5' : 'left-0.5'}`} />
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-11">
        <button
          type="button"
          onClick={preview}
          disabled={snd.unavailable}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#c8c5ca] px-3 py-1.5 text-xs font-semibold text-[#47464a] transition-colors hover:bg-[#f4f2fd] disabled:opacity-50"
        >
          {snd.playing
            ? <MdGraphicEq className="text-base text-[#1b6b51]" aria-hidden="true" />
            : <MdPlayArrow className="text-base" aria-hidden="true" />}
          {snd.playing ? 'Playing…' : 'Preview sound'}
        </button>
        {!enabled && <span className="text-xs text-[#47464a]">Sound is off. Notifications still arrive silently.</span>}
      </div>

      {hint && (
        <p role="status" className={`mt-2 flex items-start gap-1.5 pl-11 text-xs ${hint.tone === 'error' ? 'text-red-600' : 'text-amber-700'}`}>
          <MdInfoOutline className="mt-0.5 flex-shrink-0 text-sm" aria-hidden="true" />
          {hint.text}
        </p>
      )}

      <p className="mt-2 pl-11 text-[11px] leading-snug text-[#47464a]">
        Plays only while PlantAid is open. When it is closed or in the background, your device uses its own notification sound.
      </p>
    </div>
  );
}
