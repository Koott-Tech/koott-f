// The names in the local koott-b therapist list (/api/public/psychologists) on
// 2026-12-08, as the coordinator read them; public profile names only. The SEO
// mode's therapists (seoTherapists.mjs) are these people, and the matcher test
// (src/lib/__tests__/therapistSeo.test.js) opens every live /service-page URL
// against them. "Prijitha " keeps the trailing space the record has.
export const REAL_THERAPIST_NAMES = [
  'Jerin Abraham K', 'Soumyata PC', 'Sreelakshmi N', 'Rahul Nair', 'R Arun', 'Nikita Elizabeth Roy',
  'Vishnu Prasad', 'Sonu Joseph', 'Dr. Aswathi Usha Raman', 'Dr. Aswathy Balan', 'Nisha P Joy',
  'Fathima Hiba', 'Liana Sameer', 'Dr. Gayathri V', 'Midhun Ramesh', 'Aswathy Sampath',
  'Pameela Ajithkumar', 'Dr. Athullya Nair', 'Jalita James', 'Sreerag Babu', 'Thejaswini M R',
  'Zuhana R Iqbal', 'Ranina Najeeb', 'Adheeba Beevi BK', 'Ayisha Nejili', 'Shuhaima Hanna Katti',
  'Dr. Sangeetha O S', 'Irene Cherian', 'Swathi TO', 'Dr. Thaniya K Leela', 'Prijitha ', 'Akash Mohan',
  'Athulya O', 'Thresiamma G',
];

/** A list record for a name: first_name is every word but the last. */
export function recordFor(name) {
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : '';
  return { name, first_name: words.join(' '), last_name: last };
}
