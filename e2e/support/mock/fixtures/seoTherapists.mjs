// Therapists for the SEO check only (createMockApi({ mode: 'seo' })), shaped
// like koott-b after migration 0041 and its slug loader:
//   - SEO_THERAPISTS, the list: the people of the local koott-b list
//     (realTherapistNames.mjs). The 32 with a live koott.in page carry its
//     `slug`, `seo_title` and `seo_description` (from koott-b's backup of the live
//     pages, e2e/seo/fixtures/content.json); Rahul Nair and Vishnu Prasad have none (null).
//   - SEO_BY_SLUG, GET /public/psychologists/by-slug/:slug: those 32, plus the
//     live pages whose people are not listed: Neeraja S Mahesh, Renima K Prema and
//     every therapist of the backup who is not named below (story 8.2: a page new on
//     koott.in answers, and booking stays off until staff switch the person on;
//     Madhuri Anil Pawar is the first). They are `bookable: false`, as koott-b
//     answers for an is_active=false therapist. Listed ones are `bookable: true`.
// Role and photo are placeholders; nothing else is real. (The two Koottukaari
// URLs are plans, and redirect to /plans-pricing.)
//
// The gate and the journeys never see these: their list stays the six people
// in therapists.mjs, so no screenshot changes.

import { readFileSync } from 'node:fs';
import { REAL_THERAPIST_NAMES, recordFor } from './realTherapistNames.mjs';

/** The therapists of koott-b's backup: { slug, name, seo_title, seo_description }. */
const BACKED_UP = JSON.parse(readFileSync(new URL('../../../seo/fixtures/content.json', import.meta.url), 'utf8')).therapists;

/** The live pages known when 0041 was built → the koott-b record's name, as its slug loader sets it. */
const SLUGS_OF_0041 = {
  'adheeba-beevi-bk': 'Adheeba Beevi BK',
  'akash-mohan': 'Akash Mohan',
  'aswathy-sampath': 'Aswathy Sampath',
  'athulya-o': 'Athulya O',
  'ayisha-nejili': 'Ayisha Nejili',
  'dr-aswathi-usha-raman': 'Dr. Aswathi Usha Raman',
  'dr-aswathy-balan': 'Dr. Aswathy Balan',
  'dr-athullya-nair': 'Dr. Athullya Nair',
  'dr-gayathri-vijayalakshmi': 'Dr. Gayathri V',
  'dr-sangeetha-o-s-1': 'Dr. Sangeetha O S',
  'dr-thaniya-k-leela': 'Dr. Thaniya K Leela',
  'fathima-hiba': 'Fathima Hiba',
  'fathima-liana': 'Liana Sameer',
  'irene-mariam': 'Irene Cherian',
  'jalita-james': 'Jalita James',
  'jerin-abraham-k': 'Jerin Abraham K',
  'midhun-ramesh': 'Midhun Ramesh',
  'neeraja-s-mahesh': 'Neeraja S Mahesh',
  'nikita-elizabeth-roy': 'Nikita Elizabeth Roy',
  'nisha-p-joy': 'Nisha P Joy',
  'pameela-ajithkumar': 'Pameela Ajithkumar',
  prijitha: 'Prijitha ',
  'r-arun': 'R Arun',
  'ranina-najeeb': 'Ranina Najeeb',
  'renima-k-prema-1': 'Renima K Prema',
  'shuhaima-katti': 'Shuhaima Hanna Katti',
  'sonu-joseph': 'Sonu Joseph',
  'soumyata-pc': 'Soumyata PC',
  'sreelakshmi-n': 'Sreelakshmi N',
  'sreerag-babu': 'Sreerag Babu',
  'swathi-t-o': 'Swathi TO',
  'thejaswini-m-r': 'Thejaswini M R',
  'thresiamma-g': 'Thresiamma G',
  'zuhana-r-iqbal': 'Zuhana R Iqbal',
};

const NEW_ON_LIVE = BACKED_UP.filter((t) => !Object.hasOwn(SLUGS_OF_0041, t.slug));

/** Every live /service-page/<slug> → the koott-b record's name. */
export const LIVE_SLUGS = { ...SLUGS_OF_0041, ...Object.fromEntries(NEW_ON_LIVE.map((t) => [t.slug, t.name])) };

/** Live koott.in therapist pages whose person is not in the local list (not listed in koott-b). */
export const LIVE_ONLY_NAMES = ['Neeraja S Mahesh', 'Renima K Prema', ...NEW_ON_LIVE.map((t) => t.name)];

const liveCopy = (slug) => BACKED_UP.find((t) => t.slug === slug) || {};
const slugOfName = Object.fromEntries(Object.entries(LIVE_SLUGS).map(([slug, name]) => [name, slug]));

const AVATARS = ['ann-press', 'aspen-lubin', 'jaydon-aminoff', 'john-clarkson', 'kianna-vaccaro', 'livia-saris', 'maria-lubin', 'michael-ekstrom'];
const roleOf = (name) => (/^dr\b/i.test(name) ? 'Consultant Psychologist' : 'Psychologist');

function record(full, i) {
  const n = String(i + 1).padStart(12, '0');
  const { name, first_name: first, last_name: last } = recordFor(full);
  const slug = slugOfName[full] || null;
  const live = slug ? liveCopy(slug) : {};
  const description = `${name} offers online counselling in Malayalam and English at Koott.`;
  return {
    id: `b5e0c3d1-2222-4b7c-8d02-${n}`,
    first_name: first,
    last_name: last,
    name,
    designation: roleOf(name),
    experience_years: 5,
    cover_image_url: `/avatars/${AVATARS[i % AVATARS.length]}.webp`,
    price: 1500,
    display_order: 100 + i,
    area_of_expertise: ['anxiety', 'relationships'],
    description,
    short_description: description,
    card_intro: null,
    personality_traits: [],
    specialist_category: null,
    session_modes: ['online'],
    languages: ['Malayalam', 'English'],
    slug,
    seo_title: live.seo_title || null,
    seo_description: live.seo_description || null,
  };
}

const ALL = [...REAL_THERAPIST_NAMES, ...LIVE_ONLY_NAMES].map(record);

/** GET /public/psychologists (SEO mode adds these): listed people only. */
export const SEO_THERAPISTS = ALL.filter((t) => !LIVE_ONLY_NAMES.includes(t.name));

/**
 * The no-0041 backend (`seo:check -- --backend no-0041`), as production's koott-b
 * answered on 2026-12-09: the same listed people with no `slug`, `seo_title` or
 * `seo_description`, and no by-slug endpoint (every by-slug request is a 404).
 */
export const SEO_THERAPISTS_NO_0041 = SEO_THERAPISTS.map(({ slug, seo_title, seo_description, ...rest }) => rest);

/** Live therapist URLs whose people only exist once 0041's loader ran (not in the list). */
export const NEEDS_0041_SLUGS = Object.keys(LIVE_SLUGS).filter((s) => LIVE_ONLY_NAMES.includes(LIVE_SLUGS[s]));

/** GET /public/psychologists/by-slug/:slug → the record (with `bookable`), or null. Case-insensitive. */
export function seoTherapistBySlug(slug) {
  const want = String(slug || '').toLowerCase();
  const t = ALL.find((r) => r.slug && r.slug === want);
  return t ? { ...t, bookable: !LIVE_ONLY_NAMES.includes(t.name) } : null;
}
