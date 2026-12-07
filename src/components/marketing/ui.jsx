'use client';

/**
 * Shared pieces of the /marketing analytics pages: number formats, labels,
 * and the width hook and small-country dots the world map uses
 * (src/components/admin/marketing/WorldMap.jsx). The old dashboard's own SVG
 * charts went with it (admin redesign S7.2); the pages draw with
 * src/components/admin/marketing/charts.jsx.
 */

import { useEffect, useState } from 'react';

/* ------------------------------------------------------------ format */

export const nf = new Intl.NumberFormat('en-IN');
export const N = (x) => nf.format(Math.round(x || 0));
export const compact = (x) => {
  const v = Math.abs(x || 0);
  if (v >= 1e6) return `${(x / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (v >= 1e3) return `${(x / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return N(x);
};
export const INR = (x) => `₹${compact(x)}`;
export const INRfull = (x) => `₹${N(x)}`;
export const duration = (s) => { const m = Math.floor((s || 0) / 60); const r = Math.round((s || 0) % 60); return m ? `${m}m ${r}s` : `${r}s`; };
export const ymd = (d) => d.toISOString().slice(0, 10);
export const addDays = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
export const fmtDay = (s, opts = { month: 'short', day: 'numeric' }) => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
export const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const slotLabel = (slot) => `${(slot * 2) % 12 || 12} ${slot < 6 ? 'AM' : 'PM'}`;
export const ELEMENT = {
  hero_consult_now: 'Consult now', hero_find_match: 'Find the match', hero_book_slot: 'Book a slot now',
  hero_find_by_concern: 'Find therapist by concern', card_book_now: 'Book Now', card_view_profile: 'View profile',
  card_avatar: 'Therapist photo', header_sign_in: 'Sign in', header_therapists: 'Therapists', therapists_more: 'More therapists',
};

/* ------------------------------------------------------------ world map */

export function useWidth(ref, min = 200) {
  // 480 only until the observer reports; the svg is scaled to its box meanwhile,
  // so a stale number is never visible as overflow.
  const [w, setW] = useState(480);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(min, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref, min]);
  return w;
}

// Small countries missing from the 110m world map, drawn as dots.
export const SMALL = { Singapore: [103.82, 1.35], Bahrain: [50.55, 26.07], 'Hong Kong': [114.17, 22.3], Maldives: [73.5, 4.2], Malta: [14.4, 35.9] };
