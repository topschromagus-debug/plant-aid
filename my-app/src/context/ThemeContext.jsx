import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

// Theme modes: 'light' | 'dark' | 'system' (follow the device). Stored in localStorage;
// index.html applies the saved/system theme before first paint to avoid a flash.
const STORAGE_KEY = 'plantaid_theme';
const MODES = ['light', 'dark', 'system'];
const MEDIA = '(prefers-color-scheme: dark)';

const ThemeContext = createContext(null);

function readMode() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return MODES.includes(saved) ? saved : 'system';
  } catch {
    return 'system';
  }
}

// Live "device prefers dark" value that updates when the OS theme changes.
function subscribeSystem(callback) {
  const mq = window.matchMedia(MEDIA);
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}
const getSystemDark = () => window.matchMedia(MEDIA).matches;

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(readMode);
  const systemDark = useSyncExternalStore(subscribeSystem, getSystemDark, () => false);

  const dark = mode === 'dark' || (mode === 'system' && systemDark);

  const firstRun = useRef(true);

  useEffect(() => {
    const root = document.documentElement;
    // Brief colour-only transition on a real theme change (not on first paint, not for reduced motion).
    let timer;
    if (!firstRun.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('theme-switching');
      timer = setTimeout(() => root.classList.remove('theme-switching'), 260);
    }
    firstRun.current = false;
    root.classList.toggle('dark', dark);
    root.style.colorScheme = dark ? 'dark' : 'light';

    // Keep the browser / installed-PWA chrome in step with the theme.
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = dark ? '#0f0f0f' : '#fbf8ff';
    return () => clearTimeout(timer);
  }, [dark]);

  // Stay in sync if the theme is changed in another tab.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setModeState(readMode());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setMode = useCallback((next) => {
    if (!MODES.includes(next)) return;
    setModeState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* storage unavailable */ }
  }, []);

  const toggleTheme = useCallback(() => setMode(dark ? 'light' : 'dark'), [dark, setMode]);

  const value = useMemo(
    () => ({ mode, setMode, dark, resolved: dark ? 'dark' : 'light', toggleTheme }),
    [mode, setMode, dark, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
};
