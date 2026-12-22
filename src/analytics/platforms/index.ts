/**
 * Which advertising and analytics platforms this build may talk to (story 6.1).
 *
 *   Google Ads        NEXT_PUBLIC_GOOGLE_ADS_ENABLED=true
 *                     NEXT_PUBLIC_GOOGLE_ADS_ID, NEXT_PUBLIC_GOOGLE_ADS_LABEL
 *   Google Analytics  NEXT_PUBLIC_GA_ENABLED=true
 *                     NEXT_PUBLIC_GA_MEASUREMENT_ID
 *   Meta pixel        NEXT_PUBLIC_META_PIXEL_ENABLED=true
 *                     NEXT_PUBLIC_META_PIXEL_ID
 *
 * A platform is on only when its switch is exactly `true` AND its ids are set.
 * With none of them (the default) nothing is loaded and nothing is sent. The
 * values are fixed when the site is built; no id is ever written in the code.
 *
 * Read by the site (google.js, meta.js, conversions.js) and by next.config.mjs,
 * which allows a platform's hosts in the security policy only when it is on. So
 * this is plain, erasable TypeScript with no imports, like lib/api/config (package.json
 * here tells Node it is an ES module).
 */

export interface Platforms {
  googleAds: { id: string; label: string } | null;
  googleAnalytics: { id: string } | null;
  metaPixel: { id: string } | null;
}

const text = (value: string | undefined): string => (value || '').trim();
const isOn = (value: string | undefined): boolean => text(value) === 'true';

// Each setting is written out in full below so Next inlines it into browser code.
const read = () => ({
  googleAds: {
    on: isOn(process.env.NEXT_PUBLIC_GOOGLE_ADS_ENABLED),
    id: text(process.env.NEXT_PUBLIC_GOOGLE_ADS_ID),
    label: text(process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL),
  },
  googleAnalytics: {
    on: isOn(process.env.NEXT_PUBLIC_GA_ENABLED),
    id: text(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID),
  },
  metaPixel: {
    on: isOn(process.env.NEXT_PUBLIC_META_PIXEL_ENABLED),
    id: text(process.env.NEXT_PUBLIC_META_PIXEL_ID),
  },
});

/** The platforms that are on, each with its ids; null for one that is off. */
export function platforms(): Platforms {
  const { googleAds: ads, googleAnalytics: ga, metaPixel: meta } = read();
  return {
    googleAds: ads.on && ads.id && ads.label ? { id: ads.id, label: ads.label } : null,
    googleAnalytics: ga.on && ga.id ? { id: ga.id } : null,
    metaPixel: meta.on && meta.id ? { id: meta.id } : null,
  };
}

/** One line per platform that is switched on but has an id missing (it stays off). */
export function platformWarnings(): string[] {
  const { googleAds: ads, googleAnalytics: ga, metaPixel: meta } = read();
  const line = (name: string, missing: (string | false)[]) => {
    const names = missing.filter(Boolean);
    return names.length ? [`${name} is switched on but ${names.join(' and ')} ${names.length > 1 ? 'are' : 'is'} not set, so it stays off.`] : [];
  };
  return [
    ...(ads.on ? line('Google Ads', [!ads.id && 'NEXT_PUBLIC_GOOGLE_ADS_ID', !ads.label && 'NEXT_PUBLIC_GOOGLE_ADS_LABEL']) : []),
    ...(ga.on ? line('Google Analytics', [!ga.id && 'NEXT_PUBLIC_GA_MEASUREMENT_ID']) : []),
    ...(meta.on ? line('Meta pixel', [!meta.id && 'NEXT_PUBLIC_META_PIXEL_ID']) : []),
  ];
}
