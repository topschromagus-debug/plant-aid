import { useCallback, useState } from 'react';

const KEY = 'plantaid.video.lang';

// 'en' | 'fil' — remembered per device; defaults to English.
export default function useVideoLanguage() {
  const [lang, setLangState] = useState(() => {
    try {
      return localStorage.getItem(KEY) === 'fil' ? 'fil' : 'en';
    } catch {
      return 'en';
    }
  });
  const setLang = useCallback((next) => {
    setLangState(next);
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
  }, []);
  return [lang, setLang];
}
