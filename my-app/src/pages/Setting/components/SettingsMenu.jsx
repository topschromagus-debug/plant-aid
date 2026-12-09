import React from 'react';


import { MdPersonOutline,MdNotificationsNone, MdDeveloperBoard, MdGavel, MdHelpOutline,
   MdChevronRight, MdLogout, MdLightMode, MdDarkMode, MdSettingsBrightness, MdCheckCircle, MdPalette, MdCenterFocusStrong, MdErrorOutline} from 'react-icons/md';
import { useTheme } from '../../../context/ThemeContext';

const THEME_OPTIONS = [
  { value: 'light',  label: 'Light',  icon: MdLightMode },
  { value: 'dark',   label: 'Dark',   icon: MdDarkMode },
  { value: 'system', label: 'System', icon: MdSettingsBrightness },
];

// Tiny mock of the app in each theme, so the choice is visual.
function ThemePreview({ value }) {
  // Fixed inline colours on purpose: the global dark layer remaps utility classes
  // (bg-white, bg-[#fbf8ff]…), which would make the "Light" thumbnail look dark in dark mode.
  const swatch = (c) => (
    <div className="absolute inset-0 p-2 space-y-1.5" style={{ background: c.bg }}>
      <div className="h-1.5 w-1/2 rounded" style={{ background: c.accent }} />
      <div className="h-6 rounded-md" style={{ background: c.card, border: `1px solid ${c.line}` }} />
      <div className="h-1.5 w-3/4 rounded" style={{ background: c.line }} />
    </div>
  );
  const light = swatch({ bg: '#fbf8ff', card: '#ffffff', line: '#c8c5ca', accent: '#1b6b51' });
  const darkP = swatch({ bg: '#0f0f0f', card: '#1c1c1f', line: '#3f3f46', accent: '#4fc79b' });
  return (
    <div className="relative h-12 sm:h-16 w-full rounded-xl overflow-hidden border border-black/10 dark:border-white/10" aria-hidden="true">
      {value === 'light' && light}
      {value === 'dark' && darkP}
      {value === 'system' && (
        <>
          {light}
          <div className="absolute inset-0" style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}>{darkP}</div>
        </>
      )}
    </div>
  );
}

function AppearanceCard() {
  const { mode, setMode, resolved } = useTheme();
  const summary = mode === 'system'
    ? `Following your device (currently ${resolved})`
    : `${mode === 'dark' ? 'Dark' : 'Light'} theme`;

  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-lg sm:text-xl font-bold px-1 mb-1 text-black dark:text-white">Appearance</h2>
      <div className="bg-white dark:bg-zinc-900 border border-[#c8c5ca]/50 dark:border-zinc-700/50 rounded-3xl p-4 sm:p-5 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.05)] dark:shadow-zinc-900/20">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-[#a6f2d1] text-[#237157] flex items-center justify-center flex-shrink-0">
            <MdPalette className="text-lg" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1a1b22] dark:text-white">Theme</p>
            <p className="text-xs text-[#47464a] dark:text-gray-400 break-words">{summary}</p>
          </div>
        </div>

        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2 sm:gap-3" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
            const selected = mode === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setMode(value)}
                className={`relative flex flex-col min-w-0 gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-2xl border-2 text-left transition-all active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b6b51] ${
                  selected
                    ? 'border-[#1b6b51] bg-[#1b6b51]/5'
                    : 'border-transparent bg-zinc-50 dark:bg-zinc-800/60 hover:border-[#1b6b51]/40'
                }`}
              >
                <span className="relative block">
                  <ThemePreview value={value} />
                  {/* Check sits on the preview so it never competes with the label for width */}
                  {selected && (
                    <MdCheckCircle
                      aria-hidden="true"
                      className="absolute top-1 right-1 text-base text-[#1b6b51] dark:text-[#4fc79b] bg-white dark:bg-zinc-900 rounded-full"
                    />
                  )}
                </span>
                <span className="flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 min-w-0 px-0.5 sm:px-1 pb-0.5 text-[11px] sm:text-xs font-bold text-[#1a1b22] dark:text-white">
                  <Icon aria-hidden="true" className="hidden min-[360px]:block flex-shrink-0 text-sm sm:text-base text-[#47464a] dark:text-gray-300" />
                  <span className="truncate">{label}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-[#47464a] dark:text-gray-400 mt-3 leading-relaxed">
          System matches your phone or computer and switches automatically with it.
        </p>
      </div>
    </div>
  );
}


// Scanning Preferences: Auto-Save Scanned Plants.
// `autoSave` is null while the stored value is still loading (toggle disabled, never
// guessed), true/false once known.
function ScanningPreferencesCard({ autoSave, saving, error, onToggle }) {
  const loading = autoSave === null;
  const on = autoSave === true;
  return (
    <div className="flex flex-col gap-2 mt-5">
      <h2 className="text-lg sm:text-xl font-bold px-1 mb-1 text-black dark:text-white">Scanning Preferences</h2>
      <div className="bg-white dark:bg-zinc-900 border border-[#c8c5ca]/50 dark:border-zinc-700/50 rounded-3xl p-4 sm:p-5 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.05)] dark:shadow-zinc-900/20">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#a6f2d1] text-[#237157] flex items-center justify-center flex-shrink-0">
              {saving || loading
                ? <span className="w-4 h-4 border-2 border-[#1b6b51]/30 border-t-[#1b6b51] rounded-full animate-spin" />
                : <MdCenterFocusStrong className="text-lg" />}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#1a1b22] dark:text-white">Auto-Save Scanned Plants</p>
              <p className="text-xs text-[#47464a] dark:text-gray-400">
                Automatically add successfully identified plants to My Collection.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Auto-Save Scanned Plants"
            disabled={loading || saving}
            onClick={() => onToggle(!on)}
            className={`relative w-11 h-6 rounded-full transition-colors duration-200 flex-shrink-0 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b6b51] ${on ? 'bg-[#1b6b51]' : 'bg-[#c8c5ca]'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all duration-200 ${on ? 'left-5' : 'left-0.5'}`} />
          </button>
        </div>
        {!loading && !on && (
          <p className="text-[11px] text-[#47464a] dark:text-gray-400 mt-3 leading-relaxed">
            Off: scans are still identified and kept in your history, but a plant is only added when you tap Save to My Collection.
          </p>
        )}
        {error && (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2 mt-3">
            <MdErrorOutline className="flex-shrink-0" /> {error}
          </p>
        )}
      </div>
    </div>
  );
}

// eslint-disable-next-line no-unused-vars
export default function SettingsMenu({ onOpen, profileName, autoSave = null, autoSaveSaving = false, autoSaveError = null, onToggleAutoSave = () => {} }) {
  const settingsRows = [
    { label: 'Profile Adjustments',  icon: MdPersonOutline,     modal: 'profile'       },
    { label: 'Notification Toggles', icon: MdNotificationsNone, modal: 'notifications' },
    { label: 'About Developer Bios', icon: MdDeveloperBoard,    modal: 'developer'     },
    { label: 'Terms & Conditions',   icon: MdGavel,             modal: 'terms'         },
    { label: 'Help & FAQ',           icon: MdHelpOutline,       modal: 'help'          },
  ];

  return (
    <div className="flex flex-col gap-2">
      <AppearanceCard />
      <ScanningPreferencesCard autoSave={autoSave} saving={autoSaveSaving} error={autoSaveError} onToggle={onToggleAutoSave} />

      <h2 className="text-lg sm:text-xl font-bold px-1 mt-5 mb-3 text-black dark:text-white">Suite Configuration</h2>

      <div className="flex flex-col bg-white dark:bg-zinc-900 border border-[#c8c5ca]/50 dark:border-zinc-700/50 rounded-3xl overflow-hidden shadow-[0_10px_30px_-10px_rgba(0,0,0,0.05)] dark:shadow-zinc-900/20">
        {settingsRows.map((row, index) => (
          <React.Fragment key={index}>
            <button
              onClick={() => onOpen(row.modal)}
              className="flex items-center justify-between px-4 sm:px-5 py-4 hover:bg-[#f4f2fd] transition-colors group w-full text-left"
            >
              <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <row.icon className="text-[#47464a] group-hover:text-black text-xl transition-colors flex-shrink-0" />
                <span className="text-sm text-[#1a1b22] font-semibold truncate">{row.label}</span>
              </div>
              <MdChevronRight className="text-[#78767b] text-xl transition-transform group-hover:translate-x-1 flex-shrink-0" />
            </button>
            {index < settingsRows.length - 1 && (
              <div className="h-px bg-[#c8c5ca]/20 mx-4 sm:mx-5" />
            )}
          </React.Fragment>
        ))}
      </div>





      <button
        onClick={() => onOpen('logout')}
        className="mt-4 w-full py-4 bg-[#ffdad6]/20 border border-[#ffdad6] rounded-2xl text-[#ba1a1a] font-bold flex items-center justify-center gap-2 hover:bg-[#ffdad6]/40 transition-all active:scale-95 duration-200 text-sm"
      >
        <MdLogout className="text-lg" />
        Sign Out
      </button>

      <div className="pt-8">
        <p className="text-center text-sm text-[#47464a] italic">"Precision care for every leaf."</p>
      </div>
    </div>
  );
}
