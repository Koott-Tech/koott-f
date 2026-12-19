'use client';

import { useEffect, useState } from 'react';
import { HERO_THEME_ATTR, heroTheme } from './heroSeason';

/** The hero's version (D11.2, lib/heroSeason): marks <html> with the hero's version (on mount) and returns it; null on the server and the first paint. */
export function useHeroTheme() {
  const [theme, setTheme] = useState(null);
  useEffect(() => {
    const t = heroTheme({ date: new Date(), search: window.location.search });
    document.documentElement.setAttribute(HERO_THEME_ATTR, t);
    setTheme(t);
  }, []);
  return theme;
}
