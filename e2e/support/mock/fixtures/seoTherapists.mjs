// Therapists for the SEO check only (createMockApi({ mode: 'seo' })): the
// people of the local koott-b list (realTherapistNames.mjs), plus the two live
// /service-page URLs whose people are not in it (Neeraja S Mahesh, Renima K
// Prema; names from the published koott.in pages), so every one of the 34 live
// therapist URLs opens a profile. (The two Koottukaari URLs are plans, and
// redirect to /plans-pricing.) Role and photo
// are placeholders; nothing else is real.
//
// The gate and the journeys never see these: their /public/psychologists list
// stays the six people in therapists.mjs, so no screenshot changes.

import { REAL_THERAPIST_NAMES, recordFor } from './realTherapistNames.mjs';

/** Live koott.in therapist pages whose person is not in the local list. */
export const LIVE_ONLY_NAMES = ['Neeraja S Mahesh', 'Renima K Prema'];

const AVATARS = ['ann-press', 'aspen-lubin', 'jaydon-aminoff', 'john-clarkson', 'kianna-vaccaro', 'livia-saris', 'maria-lubin', 'michael-ekstrom'];
const roleOf = (name) => (/^dr\b/i.test(name) ? 'Consultant Psychologist' : 'Psychologist');

export const SEO_THERAPISTS = [...REAL_THERAPIST_NAMES, ...LIVE_ONLY_NAMES].map((full, i) => {
  const n = String(i + 1).padStart(12, '0');
  const { name, first_name: first, last_name: last } = recordFor(full);
  const designation = roleOf(name);
  const photo = `/avatars/${AVATARS[i % AVATARS.length]}.webp`;
  const description = `${name} offers online counselling in Malayalam and English at Koott.`;
  return {
    id: `b5e0c3d1-2222-4b7c-8d02-${n}`,
    first_name: first,
    last_name: last,
    name,
    designation,
    experience_years: 5,
    cover_image_url: photo,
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
  };
});
