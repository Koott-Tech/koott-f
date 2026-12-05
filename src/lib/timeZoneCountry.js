/**
 * Time zone → country, for the account page's "Time zone" row (Figma 8055:4189:
 * a round flag and the country in capitals). Countries that span several zones also
 * name the zone in brackets, e.g. "USA (EST)", so the row still says which one.
 *
 * Covers where Koott's clients are (India, the Gulf, and the Malayali diaspora); any
 * other zone falls back to its city name from the IANA id.
 */

const ZONES = {
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN',
  'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW',
  'Asia/Muscat': 'OM', 'Asia/Bahrain': 'BH', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY',
  'Asia/Colombo': 'LK', 'Asia/Kathmandu': 'NP', 'Asia/Dhaka': 'BD', 'Asia/Karachi': 'PK',
  'Asia/Tokyo': 'JP', 'Asia/Hong_Kong': 'HK', 'Asia/Shanghai': 'CN', 'Asia/Manila': 'PH',
  'Asia/Bangkok': 'TH', 'Asia/Seoul': 'KR', 'Asia/Jerusalem': 'IL', 'Asia/Maldives': 'MV',
  'Indian/Maldives': 'MV', 'Asia/Jakarta': 'ID', 'Asia/Makassar': 'ID', 'Asia/Jayapura': 'ID',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Berlin': 'DE', 'Europe/Paris': 'FR',
  'Europe/Amsterdam': 'NL', 'Europe/Rome': 'IT', 'Europe/Madrid': 'ES', 'Europe/Zurich': 'CH',
  'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK', 'Europe/Helsinki': 'FI',
  'Europe/Warsaw': 'PL', 'Europe/Vienna': 'AT', 'Europe/Brussels': 'BE', 'Europe/Lisbon': 'PT',
  'Europe/Prague': 'CZ', 'Europe/Malta': 'MT', 'Europe/Moscow': 'RU',
  'Africa/Johannesburg': 'ZA', 'Africa/Nairobi': 'KE', 'Africa/Lagos': 'NG', 'Africa/Cairo': 'EG',
  'Pacific/Auckland': 'NZ',
};

/* Countries with more than one zone: the prefix of their IANA ids maps them. */
const MULTI = [
  [/^America\/(New_York|Detroit|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Boise|Indiana|Kentucky)|^Pacific\/Honolulu/, 'US'],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal)/, 'CA'],
  [/^Australia\//, 'AU'],
  [/^America\/(Sao_Paulo|Manaus|Fortaleza|Recife|Bahia)/, 'BR'],
  [/^America\/(Mexico_City|Cancun|Tijuana|Monterrey)/, 'MX'],
];
const MULTI_ZONE = new Set(['US', 'CA', 'AU', 'BR', 'MX', 'RU', 'ID']);

const NAMES = {
  IN: 'India', AE: 'UAE', SA: 'Saudi Arabia', QA: 'Qatar', KW: 'Kuwait', OM: 'Oman', BH: 'Bahrain',
  SG: 'Singapore', MY: 'Malaysia', LK: 'Sri Lanka', NP: 'Nepal', BD: 'Bangladesh', PK: 'Pakistan',
  JP: 'Japan', HK: 'Hong Kong', CN: 'China', PH: 'Philippines', TH: 'Thailand', KR: 'Korea',
  IL: 'Israel', MV: 'Maldives', ID: 'Indonesia', GB: 'UK', IE: 'Ireland', DE: 'Germany', FR: 'France',
  NL: 'Netherlands', IT: 'Italy', ES: 'Spain', CH: 'Switzerland', SE: 'Sweden', NO: 'Norway',
  DK: 'Denmark', FI: 'Finland', PL: 'Poland', AT: 'Austria', BE: 'Belgium', PT: 'Portugal',
  CZ: 'Czechia', MT: 'Malta', RU: 'Russia', ZA: 'South Africa', KE: 'Kenya', NG: 'Nigeria',
  EG: 'Egypt', NZ: 'New Zealand', US: 'USA', CA: 'Canada', AU: 'Australia', BR: 'Brazil', MX: 'Mexico',
};

/* en-US only knows US abbreviations; each country's own English names its zones. */
const LOCALE = { AU: 'en-AU', CA: 'en-CA', BR: 'pt-BR', MX: 'es-MX', RU: 'ru-RU', ID: 'id-ID' };
const shortZone = (tz, code) => {
  try {
    return new Intl.DateTimeFormat(LOCALE[code] || 'en-US', { timeZone: tz, timeZoneName: 'short' })
      .formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value || '';
  } catch { return ''; }
};

/** The emoji flag for an ISO country code (regional indicator letters). */
export const flagEmoji = (cc) => (cc ? String.fromCodePoint(...[...cc].map((c) => 0x1F1A5 + c.charCodeAt(0))) : '');

/**
 * { code, label } for an IANA zone: code is the ISO country (or '' when unknown) and
 * label is what the row prints, e.g. "INDIA", "USA (EST)".
 */
export function countryOfZone(tz) {
  if (!tz) return { code: '', label: '' };
  const code = ZONES[tz] || (MULTI.find(([re]) => re.test(tz)) || [])[1] || '';
  if (!code) {
    const city = tz.split('/').pop().replace(/_/g, ' ');
    return { code: '', label: city.toUpperCase() };
  }
  const name = NAMES[code].toUpperCase();
  const zone = MULTI_ZONE.has(code) ? shortZone(tz, code) : '';
  return { code, label: zone ? `${name} (${zone})` : name };
}
