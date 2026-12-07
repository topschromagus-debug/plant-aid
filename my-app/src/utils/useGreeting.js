import { useState, useEffect } from 'react';

export function getGreeting(date = new Date()) {
  const h = date.getHours();
  if (h >= 5  && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  if (h >= 17 && h < 21) return 'Good evening';
  return 'Good night'; // 21:00 – 04:59
}

// Re-evaluates every minute so the greeting changes if the page stays open.
export function useGreeting() {
  const [greeting, setGreeting] = useState(() => getGreeting());
  useEffect(() => {
    const id = setInterval(() => setGreeting(getGreeting()), 60_000);
    return () => clearInterval(id);
  }, []);
  return greeting;
}
