/**
 * Home's top-of-page words and lists (D2.1; Figma 10639:9591 with the 18 Dec SEO
 * doc, which wins on text, headings and order). Plain data and small pure
 * helpers, so the tests read them without rendering the page.
 *
 * COPY REVIEW: every value marked `copy review` below is a claim that has to be
 * checked (and proven, for the logos) before production; see decisions.md
 * "Copy review additions".
 */

/** The hero's first line, in turn every HERO_LINE_MS (H1b). The first is the one
    the server draws and the one that stays under reduced motion. */
export const HERO_LINES = [
  'Stress less',
  'Feel less anxious',
  'Improve relationships',
  'Sleep better',
  'Find your calm',
];
/** The hero's second line, under the turning one. */
export const HERO_TAIL = 'with koott';
export const HERO_LINE_MS = 3000;

/** The page's one h1 (H1; the SEO doc's text exactly). */
export const HOME_H1 = 'Kerala’s First Online Counselling Platform in Malayalam'; // copy review: "Kerala's First"
/** The therapist list's h2 (H1). */
export const HOME_LIST_H2 = 'Find your Malayali Psychologist';

/** The next line's index, wrapping round. */
export const nextLine = (i, count = HERO_LINES.length) => (count > 0 ? (i + 1) % count : 0);

/**
 * The page's numbers, in one list (D2.1). `where` says which block draws it:
 * 'hero' under the hero card (the SEO doc's hero items iii–iv), 'trust' in
 * "Why people trust Koott" (Figma 10640:9656). Every one is a copy review item.
 */
export const HOME_STATS = [
  { id: 'lives', where: 'hero', value: '1 Million+', label: 'Lives impacted' }, // copy review
  { id: 'sessions', where: 'hero', value: '46k+', label: 'Sessions completed' }, // copy review
  { id: 'easy', where: 'trust', value: '92%', tag: 'Felt Easy', label: 'Opened up in first session' }, // copy review
  { id: 'rating', where: 'trust', value: '4.8/5', mark: 'google', label: 'Google Rating' }, // copy review
];

/** The stats one block draws, in list order. */
export const statsFor = (where, stats = HOME_STATS) => stats.filter((st) => st.where === where);

/**
 * "Recognised by" (H7; Figma 10647:12006, the SEO doc's order). A logo is shown
 * only once it is `approved`: written proof of the recognition has been seen in
 * the copy review. Until then every flag stays false and the section is not
 * drawn. `src` is a file under public/; `mark` draws Figma's shield and a word
 * instead (HIPAA, DPDP); `w`/`h` are the drawn logo's size inside its 120×52 box.
 */
export const RECOGNISED_LOGOS = [
  { id: 'ksum', name: 'Kerala Startup Mission (KSUM)', src: '/design/home4/logos/ksum.svg', w: 86, h: 48, approved: false }, // copy review
  { id: 'startup-india', name: 'Startup India (DPIIT)', src: '/design/home4/logos/startup-india.png', w: 120, h: 52, approved: false }, // copy review
  { id: 'rci', name: 'RCI (Rehabilitation Council of India)', src: '/design/home4/logos/rci.png', w: 120, h: 52, approved: false }, // copy review
  { id: 'nimhans', name: 'NIMHANS', src: '/design/home4/logos/nimhans.png', w: 120, h: 52, approved: false }, // copy review
  { id: 'hipaa', name: 'HIPAA', mark: 'HIPAA', approved: false }, // copy review
  { id: 'dpdp', name: 'DPDP', mark: 'DPDP Act', approved: false }, // copy review
];

/** The logos the page may show: approved ones only, in list order. */
export const shownLogos = (logos = RECOGNISED_LOGOS) => logos.filter((l) => l.approved === true);
