import KitPage from './KitPage';

// The public kit (story 1.3): every action, display and state part in every
// state, built on tokens and react-aria-components. A working page for the
// people building the site, not for visitors: noindex, left out of the sitemap,
// linked from nowhere, and not in e2e/seo/live-urls.json. It stands without the
// legacy style layer (DS_PATHS in lib/legacyScope.js). The e2e axe check scans
// it at 390 and 1280 (e2e/journeys/kit.journey.mjs).
export const metadata = {
  title: 'Kit',
  description: 'The Koott design system parts and their states.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function Page() {
  return <KitPage />;
}
