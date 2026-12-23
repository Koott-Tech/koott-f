/**
 * About v3 (story 6.1): the copy, numbers and pictures of the 12 Dec Figma
 * frame "About us · v3 · B (shape gallery)" (10183:13858), in its order.
 * lib/aboutContent's aboutFromStored lays the published `site_about` fields
 * that have a v3 block over these.
 *
 * Held (Q19): the gallery photos, the reel stills (no video yet), the research
 * paper's address and the story's slides 2 and 3 pictures are Figma's
 * placeholders, not Koott's own; the paper's buttons stay inactive until it has
 * an address. The people's photos are today's (koott.in). Copy review: every
 * line here (X3), the stats, Koott Care Pvt Ltd, the phone and the address.
 */

import { SUPPORT_EMAIL, SUPPORT_MAILTO, SUPPORT_PHONE_INTL, SUPPORT_TEL } from '@/lib/contact';
import { sitePicture } from '@/lib/sitePictures';

const A = '/design/about';

/** Live koott.in's h1 (the mission title), kept as the page's only h1, visually hidden (INV-5). */
export const ABOUT_H1 = 'Our mission is to make mental health care feel closer, calmer, and more human';

/** The address the card's "Get Directions" opens (a map search, in a new tab; held). */
const ADDRESS_LINES = ['Office 101, VP’s Building, Mukkam,', 'Calicut, Kerala 673602'];
const MAP_SEARCH = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Koott Care Pvt Ltd, ${ADDRESS_LINES.join(' ')}`)}`;

export const ABOUT_V3 = {
  hero: {
    title: 'About Koott',
    mission: 'Our mission is to make mental health care feel closer, calmer and more human.',
  },

  /** Two rows of shapes drifting sideways (Figma's rows 1 and 2, positions as drawn). */
  gallery: {
    label: 'Photos from Koott',
    rows: [
      {
        width: 912,
        items: [
          { kind: 'photo', shape: 'blob', src: `${A}/gallery-t1.webp`, x: 0, y: 0, w: 144, h: 144 },
          { kind: 'photo', shape: 'pill', src: `${A}/gallery-f1.webp`, x: 159, y: 0, w: 216, h: 144 },
          { kind: 'photo', shape: 'star', src: `${A}/gallery-f2.webp`, x: 375, y: -6, w: 156, h: 156 },
          { kind: 'tile', shape: 'arch', x: 552, y: 0, w: 132, h: 144 },
          { kind: 'tile', shape: 'rounded', x: 696, y: 0, w: 144, h: 144 },
          { kind: 'accent', shape: 'circle', x: 852, y: 48, w: 48, h: 48 },
        ],
      },
      {
        width: 832,
        items: [
          { kind: 'photo', shape: 'star', src: `${A}/gallery-f2.webp`, x: 0, y: 0, w: 156, h: 156 },
          { kind: 'photo', shape: 'flower', src: `${A}/gallery-f3.webp`, x: 156, y: -4, w: 152, h: 152 },
          { kind: 'photo', shape: 'arch', src: `${A}/gallery-o2.webp`, x: 320, y: 0, w: 132, h: 144 },
          { kind: 'tile', shape: 'wide', x: 464, y: 0, w: 200, h: 144 },
          { kind: 'tile', shape: 'circle', x: 676, y: 0, w: 144, h: 144 },
        ],
      },
    ],
  },

  reels: {
    title: 'Life at Koott',
    items: [
      { title: 'A day at the Koott office', duration: '0:42', src: `${A}/reel-1.webp` },
      { title: 'What your first session feels like', duration: '0:42', src: `${A}/reel-2.webp` },
      { title: 'A day at the Koott office', duration: '0:42', src: `${A}/reel-1.webp` },
    ],
  },

  name: {
    malayalam: 'കൂട്ട്',
    word: 'koott',
    means: 'means company',
    line: 'The friend who sits with you, stays, and listens without judging. That\'s who we want to be when life feels heavy.',
  },

  stats: {
    label: 'Koott in numbers',
    items: [
      { value: '32K', label: 'Session hours completed with care' },
      { value: '103', label: 'Countries people reach us from' },
      { value: '45+', label: 'Team members who go beyond to help you heal' },
    ],
  },

  advisors: {
    title: 'Expert advisory board',
    people: [
      {
        name: 'Aswathy Sambath',
        role: 'Clinical Psychologist',
        focus: 'Individual, relationship and family therapy',
        chips: ['M.Phil', '8+ years'],
        photo: sitePicture('624142_9e59420cbfbe4d6b8a46816aa6f57e74~mv2.webp'),
        bio: 'A registered Clinical Psychologist with an M.Phil. and over 8 years of experience, working across individual, relationship, and family therapy. Their focus is on helping people make sense of emotional struggles, understand themselves more clearly, and find healthier ways of relating to others. The approach is collaborative and empathetic, creating a steady space where clients can explore what they feel, why it matters, and how they can gradually move toward meaningful change in their lives and relationships.',
      },
      {
        name: 'Dr. Aswathy Balan',
        role: 'Psychiatrist',
        focus: 'Mood, anxiety and personality concerns',
        // Figma repeats the first card's chips; these follow today's bio (held, copy review).
        chips: ['7+ years'],
        photo: sitePicture('624142_81608fd0589e49aba78411f9b5621243~mv2.webp'),
        bio: 'A certified psychiatrist with over 7 years of clinical experience, bringing a thoughtful and evidence-based approach to mental health care. Their work focuses on supporting people through mood, anxiety, and personality-related challenges, while also helping create greater awareness around mental health through community initiatives and public conversations, education, advocacy, and compassionate support.',
      },
      {
        // Not drawn in Figma: the lines follow today's bio (held, copy review).
        name: 'Dr. Thaniya K Leela',
        role: 'Psychologist',
        focus: 'Adolescents, women, parents and couples',
        chips: ['Ph.D.', 'M.Phil', '7+ years'],
        photo: sitePicture('624142_deb7902b1c41494a908f8abecd599452~mv2.webp'),
        bio: 'With a Ph.D. in Psychology and an M.Phil. from UiB, Norway, backed by 7+ years of experience. The work supports adolescents, women, parents, and couples as they navigate the moments in life that feel confusing, overwhelming, or heavy. Using a trauma-informed approach, the focus is on creating a space that feels safe enough for people to open up, heal, build resilience, and grow at their own pace.',
      },
    ],
  },

  leadership: {
    title: 'The people behind Koott',
    lead: 'Care is a shared responsibility here. Each of us holds a part of the journey.',
    founder: { name: 'Faisal Vysam Purath', role: 'CEO and Founder', photo: sitePicture('624142_51092bc349e24362872e738e85e51b58~mv2.webp') },
    people: [
      { name: 'Dr. Aswathy Usha Raman', role: 'Chief of Therapy Operations', photo: sitePicture('624142_139b2bb4b9d4404db3062c1fa4bff3d6~mv2.webp') },
      { name: 'Shuhaima Hanna Katti', role: 'Head of Experience and Quality', photo: sitePicture('624142_303b22d14a38437485b281d8045478ce~mv2.webp') },
      { name: 'Athulya O', role: 'Head of Client Care', photo: sitePicture('624142_770c616ee8b04b02a2c6849a25a3722f~mv2.webp') },
    ],
  },

  research: {
    title: 'Backed by research',
    journal: 'Mental Health and Social Inclusion',
    date: 'Dec 2025',
    brand: 'Koottkari',
    rest: ': a digital initiative for women’s mental health and social inclusion in India',
    sheetTitle: ['Koottkari:', 'A digital initiative for', 'women’s mental health…'],
    authors: 'Aswathi P. R., Faisal Vysam Purath, Anusmitha Praveen',
    initials: ['A', 'F', 'A'],
    published: 'Published by Aswathi, Faisal and Anusmitha',
    seal: 'Peer reviewed',
    badges: ['Peer-reviewed', 'Co-authored by our founder'],
    read: 'Read the paper',
    download: 'Download the paper',
    url: null, // held (Q19): the paper's address
  },

  story: {
    label: 'Our story',
    lead: 'In 2019, a few Malayali psychologists asked one question.',
    whatIf: 'What if',
    rest: 'help spoke your language?',
    year: '2019',
    slides: [
      { title: 'It started with a question', body: 'What if mental health support felt more personal?', photo: `${A}/story-1.webp` },
      { title: 'Help in our own language', body: 'India’s first online counselling platform made for Malayalis.', photo: null },
      { title: 'Care for every stage', body: 'Koottkari for women. Little Care for children and parents.', photo: null },
    ],
  },

  founder: {
    heading: { word: 'Note', rest: ' from founder' },
    src: `${A}/founder-note.webp`,
    width: 398,
    height: 728,
    alt: [
      'Dear friend,',
      'Koott didn’t begin as a business idea. It began as a feeling: that people deserve more than a quick fix. They deserve to be understood.',
      'I started Koott with a simple hope, to create the kind of support I wish more of us had when life felt heavy and words were hard to find.',
      'Koott means companion. It’s a promise to walk beside you, wherever you are.',
      'With you, always, Faisal',
      'Faisal Vysam Purath, Founder & CEO, Koott.',
      'A photo of Team Koott.',
    ].join(' '),
  },

  countOn: {
    title: 'What you can count on',
    items: [
      { title: 'Your language', body: 'Speak in Malayalam or English, whichever feels easier that day.' },
      { title: 'Checked experts', body: 'We review every therapist\'s qualifications and experience first.' },
      { title: 'Private by default', body: 'Sessions are never recorded or shared with anyone.' },
      { title: 'Help, soon', body: 'Most people find a slot the same day or the next.' },
    ],
  },

  join: {
    title: 'Work with us',
    body: 'We\'re hiring psychologists, counsellors and people who build.',
    cta: { label: 'See open roles', href: '/jobs' },
    image: `${A}/join.webp`,
  },

  company: {
    name: 'Koott Care Pvt Ltd',
    address: ADDRESS_LINES,
    rows: [
      { label: 'Email', value: SUPPORT_EMAIL, href: SUPPORT_MAILTO },
      { label: 'Phone', value: SUPPORT_PHONE_INTL, href: SUPPORT_TEL, underline: true },
      { label: 'Location on Map', value: 'Get Directions', href: MAP_SEARCH, external: true, underline: true },
    ],
  },
};

export default ABOUT_V3;
