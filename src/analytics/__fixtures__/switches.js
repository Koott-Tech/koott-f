// Shared by the story 6.1 suites (not a test): this build's switches, and the cookie
// choice as the banner stores it. The ids are made up.
export const ON = {
  NEXT_PUBLIC_GOOGLE_ADS_ENABLED: 'true', NEXT_PUBLIC_GOOGLE_ADS_ID: 'AW-000000000', NEXT_PUBLIC_GOOGLE_ADS_LABEL: 'TestLabel',
  NEXT_PUBLIC_GA_ENABLED: 'true', NEXT_PUBLIC_GA_MEASUREMENT_ID: 'G-TEST000000',
  NEXT_PUBLIC_META_PIXEL_ENABLED: 'true', NEXT_PUBLIC_META_PIXEL_ID: '000000000000000',
};
export const setSwitches = (env) => {
  Object.keys(ON).forEach((n) => { delete process.env[n]; });
  Object.assign(process.env, env);
};
export const storeConsent = (choice) => {
  if (choice) localStorage.setItem('koott_consent', JSON.stringify({ version: 'v2', at: 1, ...choice }));
  else localStorage.removeItem('koott_consent');
};
export const BOTH = { analytics: true, advertising: true };
export const DEFAULT = { analytics: true, advertising: false };
