// Therapists for the SEO check only (createMockApi({ mode: 'seo' })): one record
// for each of the 36 /service-page/<slug> URLs in the live baseline, so every
// therapist URL opens a profile. Names are the h1s of the published koott.in
// pages (e2e/seo/baseline.json) and the role is read from their titles; nothing
// else is real. Photos are the placeholder avatars in /public.
//
// The gate and the journeys never see these: their /public/psychologists list
// stays the six people in therapists.mjs, so no screenshot changes.

const ROWS = [
  ["Adheeba Beevi", "BK", "Psychologist", "/avatars/ann-press.webp"], // /service-page/adheeba-beevi-bk
  ["Akash", "Mohan", "Clinical Psychologist", "/avatars/aspen-lubin.webp"], // /service-page/akash-mohan
  ["Aswathy", "Sampath", "Clinical Psychologist", "/avatars/jaydon-aminoff.webp"], // /service-page/aswathy-sampath
  ["Athulya", "O", "Psychologist", "/avatars/john-clarkson.webp"], // /service-page/athulya-o
  ["Ayisha", "Nejili", "Clinical Psychologist", "/avatars/kianna-vaccaro.webp"], // /service-page/ayisha-nejili
  ["Dr. Aswathi Usha", "Raman", "Consultant Psychologist", "/avatars/livia-saris.webp"], // /service-page/dr-aswathi-usha-raman
  ["Dr. Aswathy", "Balan", "Psychiatrist", "/avatars/maria-lubin.webp"], // /service-page/dr-aswathy-balan
  ["Dr. Athullya", "Nair", "Clinical Psychologist", "/avatars/michael-ekstrom.webp"], // /service-page/dr-athullya-nair
  ["Dr. Gayathri", "Vijayalakshmi", "Psychiatrist", "/avatars/ann-press.webp"], // /service-page/dr-gayathri-vijayalakshmi
  ["Dr. Sangeetha O", "S", "Psychiatrist", "/avatars/aspen-lubin.webp"], // /service-page/dr-sangeetha-o-s-1
  ["Dr. Thaniya K", "Leela", "Consultant Psychologist", "/avatars/jaydon-aminoff.webp"], // /service-page/dr-thaniya-k-leela
  ["Fathima", "Hiba", "Psychologist", "/avatars/john-clarkson.webp"], // /service-page/fathima-hiba
  ["Fathima", "Liana", "Psychologist", "/avatars/kianna-vaccaro.webp"], // /service-page/fathima-liana
  ["Irene", "Cherian", "Psychologist", "/avatars/livia-saris.webp"], // /service-page/irene-mariam
  ["Jalita", "James", "Psychologist", "/avatars/maria-lubin.webp"], // /service-page/jalita-james
  ["Jerin Abraham", "K", "Psychologist", "/avatars/michael-ekstrom.webp"], // /service-page/jerin-abraham-k
  ["Koottukaari", "", "Psychologist", "/avatars/ann-press.webp"], // /service-page/koottukaari
  ["Koottukaari", "+", "Psychologist", "/avatars/aspen-lubin.webp"], // /service-page/koottukaari-1
  ["Midhun", "Ramesh", "Psychologist", "/avatars/jaydon-aminoff.webp"], // /service-page/midhun-ramesh
  ["Neeraja S", "Mahesh", "Psychologist", "/avatars/john-clarkson.webp"], // /service-page/neeraja-s-mahesh
  ["Nikita Elizabeth", "Roy", "Psychologist", "/avatars/kianna-vaccaro.webp"], // /service-page/nikita-elizabeth-roy
  ["Nisha P", "Joy", "Psychologist", "/avatars/livia-saris.webp"], // /service-page/nisha-p-joy
  ["Pameela", "Ajithkumar", "Consultant Psychologist", "/avatars/maria-lubin.webp"], // /service-page/pameela-ajithkumar
  ["Prijitha", "", "Clinical Psychologist", "/avatars/michael-ekstrom.webp"], // /service-page/prijitha
  ["R", "ARUN", "Clinical Psychologist", "/avatars/ann-press.webp"], // /service-page/r-arun
  ["Ranina", "Najeeb", "Psychologist", "/avatars/aspen-lubin.webp"], // /service-page/ranina-najeeb
  ["Renima K", "Prema", "Psychologist", "/avatars/jaydon-aminoff.webp"], // /service-page/renima-k-prema-1
  ["Shuhaima", "Katti", "Psychologist", "/avatars/john-clarkson.webp"], // /service-page/shuhaima-katti
  ["Sonu", "Joseph", "Psychologist", "/avatars/kianna-vaccaro.webp"], // /service-page/sonu-joseph
  ["Soumyata", "PC", "Consultant Psychologist", "/avatars/livia-saris.webp"], // /service-page/soumyata-pc
  ["Sreelakshmi", "N", "Psychologist", "/avatars/maria-lubin.webp"], // /service-page/sreelakshmi-n
  ["Sreerag", "Babu", "Psychologist", "/avatars/michael-ekstrom.webp"], // /service-page/sreerag-babu
  ["Swathi T", "O", "Consultant Psychologist", "/avatars/ann-press.webp"], // /service-page/swathi-t-o
  ["Thejaswini M", "R", "Psychologist", "/avatars/aspen-lubin.webp"], // /service-page/thejaswini-m-r
  ["Thresiamma", "G", "Clinical Psychologist", "/avatars/jaydon-aminoff.webp"], // /service-page/thresiamma-g
  ["Zuhana R", "Iqbal", "Psychologist", "/avatars/john-clarkson.webp"], // /service-page/zuhana-r-iqbal
];

export const SEO_THERAPISTS = ROWS.map(([first, last, designation, photo], i) => {
  const n = String(i + 1).padStart(12, '0');
  const name = `${first} ${last}`.trim();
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
