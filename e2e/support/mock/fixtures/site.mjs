// Site-wide content: GET /blogs (the landing page's "From our blog") and
// GET /site-config/:key (the footer reads site_footer; nothing stored → its default).
//
// The edited footer (story 2.2): with the mock's `editedFooter` switch on,
// site_footer answers EDITED_FOOTER, as staff would publish it from the admin
// "Pages → Footer" editor. Off (the default) it answers `data: null`, as
// before, so the gate, the journeys and the SEO check see today's footer.
// The Next server reads it, so the switch lives on the HTTP mock: PUT
// /__switch { "editedFooter": true } (server.mjs), then expire the `pages` tag.


export const BLOGS = [
  {
    id: 'blog-0001',
    slug: 'why-overthinking-gets-louder-at-night',
    title: 'Why overthinking gets louder at night, and three things that help',
    excerpt: 'The quiet makes room for every worry at once. Here is what helps.',
    cover_image_url: '/design/cta-1.webp',
    published_at: '2026-11-30T05:00:00.000Z',
  },
  {
    id: 'blog-0002',
    slug: 'starting-therapy-when-family-does-not-believe-in-it',
    title: 'How to start therapy when your family does not believe in it',
    excerpt: 'You can look after yourself without winning the argument first.',
    cover_image_url: '/design/cta-2.webp',
    published_at: '2026-11-21T05:00:00.000Z',
  },
  {
    id: 'blog-0003',
    slug: 'small-habits-for-low-mood-days',
    title: 'Five small habits that make low-mood days lighter',
    excerpt: 'None of them needs energy you do not have.',
    cover_image_url: '/design/cta-3.webp',
    published_at: '2026-11-12T05:00:00.000Z',
  },
];

/** GET /blogs?limit=n → data */
export const blogList = ({ limit = 200 } = {}) => ({
  blogs: BLOGS.slice(0, Number(limit) || BLOGS.length),
  pagination: { page: 1, limit: Number(limit) || 200, total: BLOGS.length },
});

const clone = (v) => JSON.parse(JSON.stringify(v));
const swap = (links, label, next) => links.map((l) => (l.label === label ? next : l));

/** What the edited footer changes, by section (one label and href each), and the one unsafe link. */
export const FOOTER_EDITS = {
  experts: { label: 'Find a counsellor', href: '/book-malayali-psychologists?from=footer' }, // in place of Couple Therapy (Services)
  koott: { label: 'Work at Koott', href: '/jobs?from=footer-koott' },
  support: { label: 'Write to us', href: '/get-in-touch?from=footer' },
  legal: { label: 'Refunds and cancellations', href: '/refund-policy?from=footer' },
  join: { label: 'Join our team', href: '/jobs?from=footer' },
  sitemap: { label: 'Site map', href: '/sitemap.xml?from=footer' },
  social: { icon: 'youtube', label: 'Koott on YouTube', href: 'https://www.youtube.com/@koott-test' },
  copyright: '© Koott Care 2027',
  crisis: 'In danger right now? Call 112 or go to the nearest hospital.',
  helpline: 'Tele-MANAS, any hour: 14416.',
  company: 'Koott Care Test Pvt. Ltd.',
  address: ['2 Test Road, Puthiyara', 'Kozhikode, Kerala 673004'],
  unsafe: { label: 'Unsafe link', href: 'javascript:alert(1)' },
};

const L = (label, href, live = true) => ({ label, href, live });
const T = (label, href, live, tag) => ({ ...L(label, href, live), tag });

/**
 * The seeded site_footer (src/data/footerConfig.js DEFAULT_FOOTER as
 * seedFooterConfig.js stores it: the SEO doc's links from sitePages, each with
 * its live flag, D1.3), copied here because the mock runs in plain Node and
 * can't load app modules. The footerContent unit test checks the same seed
 * renders today's footer.
 */
export const SEEDED_FOOTER = {
  brand: { company: 'Koott Care Pvt. Ltd.', address: ['Mini Bypass Road, Puthiyara', 'Kozhikode, Kerala 673004'], email: 'care@koott.in', phone: '+91 86060 40400', whatsapp: 'https://wa.me/918606040400' },
  columns: [
    { heading: 'Experts', links: [
      L('Consultant Psychologist', '/experts/consultant-psychologist'), L('Clinical Psychologist', '/experts/clinical-psychologist'),
      L('Couple Therapist', '/experts/couple-therapist'), L('Psychiatrists', '/experts/psychiatrists'),
      L('Sex & Intimacy Specialist', '/experts/sex-and-intimacy-specialist'), L('Child Psychologists', '/experts/child-psychologists'),
      L('Parenting Specialists', '/experts/parenting-specialists'), L('Geriatric (Elderly) Specialist', '/experts/geriatric-specialist'),
    ] },
    { heading: 'Services', links: [
      L('Individual Therapy', '/services/individual-therapy'), L('Couple Therapy', '/online-couples-therapy'),
      L('Psychiatry Care', '/services/psychiatry-care'), L('Child & Teen Care', '/services/child-and-teen-care'),
      L('Sexual Care', '/services/sexual-care'), L('Parenting Support', '/services/parenting-support'),
      L('Elderly Care', '/services/elderly-care'), L('Psychological Assessments', '/assessments'),
    ] },
    { heading: 'Locations', links: [
      T('Calicut', '/locations/calicut-offline', false, 'Live'),
      T('Kochi', '/locations/kochi-offline', false, 'Soon'),
      L('View all locations', '/locations'),
    ] },
    { heading: 'Treatment Approaches', links: [
      L('Evidence-Based Psychotherapy', '/treatment-approaches/evidence-based-psychotherapy'),
      L('Trauma-Informed & Trauma-Focused Care', '/treatment-approaches/trauma-informed-care'),
      L('Psychodynamic & Integrative Approaches', '/treatment-approaches/psychodynamic-and-integrative'),
      L('Mindfulness & Body-Based Approaches', '/treatment-approaches/mindfulness-and-body-based'),
      L('Creative & Expressive Therapies', '/treatment-approaches/creative-and-expressive'),
    ] },
    { heading: 'Conditions', links: [
      L('Anxiety', '/anxiety-treatment'), L('Depression', '/depression-treatment'), L('Adult ADHD', '/adhd-treatment'),
      L('Trauma', '/counselling-for-trauma'), L('Addictions', '/addiction-treatment'),
      L('Personality Disorder', '/personality-disorder-management'), L("Women's health", '/womens-mental-health'), L('View more', '/counselling'),
    ] },
    { heading: 'Resources', links: [
      L('Content Library', '/content-library'), L('Articles', '/blog'), L('Videos', '/videos'),
      L('Free Assessments', '/free-assessments', false), L('Support Kit', '/support-kit'),
    ] },
  ],
  lowerColumns: [
    { heading: 'About Koott', links: [L('About Us', '/about-us'), L('Pricing', '/plans-pricing'), L('Events', '/event-list'), L('Careers', '/jobs'), L('Contact us', '/get-in-touch'), L('FAQ\u2019s', '/faq')] },
    { heading: 'Links', links: [
      L('Therapy Agreement', '/agreement'), L('Refund Policy', '/refundpolicy'), L('Privacy Policy', '/privacy-policy'),
      L('Terms & Conditions', '/terms-and-conditions'), L('Clinical Report Release Policy', '/clinical-report-release-policy', false),
      L('Minor Reporting Policy', '/minor-reporting-policy', false), L('Information & Security Policy', '/information-security-policy', false),
    ] },
  ],
  join: { label: 'Join us', href: '/jobs' },
  socials: [
    { icon: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/koott.in/' },
    { icon: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/koott.in/' },
    { icon: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@koott' },
    { icon: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/company/koott-in/' },
  ],
  copyright: '© Copyright 2026 Koott. All Rights Reserved.',
  sitemap: { label: 'Sitemap', href: '/site-map', live: true },
  crisis: 'If you or someone you know is experiencing at-risk behaviors or safety concerns, or any other life-threatening extreme-case issues or critical mental health situation, contact a helpline or go to the nearest hospital or extreme-case support room. Having a close family member or friend with you for support can be invaluable during this time.',
  helpline: 'For extreme-case mental health support, please call the national Tele MANAS helpline at 1-800-891-4416.',
  marks: [{ icon: 'hipaa', label: 'HIPAA' }, { icon: 'certified', label: 'CERTIFIED' }],
};

/** A published site_footer: the seeded one with FOOTER_EDITS. */
export const EDITED_FOOTER = (() => {
  const f = clone(SEEDED_FOOTER);
  const e = FOOTER_EDITS;
  f.brand.company = e.company;
  f.brand.address = e.address;
  f.columns[1].links = [...swap(f.columns[1].links, 'Couple Therapy', e.experts), e.unsafe];
  f.lowerColumns[0].links = swap(swap(f.lowerColumns[0].links, 'Careers', e.koott), 'Contact us', e.support);
  f.lowerColumns[1].links = swap(f.lowerColumns[1].links, 'Refund Policy', e.legal);
  f.join = e.join;
  f.sitemap = e.sitemap;
  f.socials = f.socials.map((s) => (s.icon === e.social.icon ? e.social : s));
  f.copyright = e.copyright;
  f.crisis = e.crisis;
  f.helpline = e.helpline;
  return f;
})();

/**
 * The edited FAQ and About pages (story 6.1, requirement 3): with the mock's
 * `editedFaq` / `editedAbout` switch on, site_faq / site_about answer these, as
 * staff would publish them from "Pages → FAQ" / "Pages → About". The About
 * edit also carries a field with no v3 block (story.title) and an unsafe
 * founder photo, which the page leaves out.
 */
export const EDITED_FAQ = {
  intro: { title: 'Frequently Asked Questions', lead: 'Edited intro line (e2e).' },
  items: [
    { q: 'Edited question one (e2e)?', a: 'Edited answer one (e2e).' },
    { q: 'Edited question two (e2e)?', a: 'Edited answer two (e2e).' },
    { q: 'A row with no answer (e2e)?', a: '' },
  ],
};

export const EDITED_ABOUT = {
  mission: { title: 'Edited mission line (e2e).' },
  story: { title: 'A field with no v3 block (e2e)' },
  leadership: {
    title: 'Edited team heading (e2e)',
    founder: { name: 'Faisal Vysam Purath', role: 'CEO and Founder', photo: 'javascript:alert(1)' },
  },
};

/**
 * GET /site-config/:key → data: nothing stored, so each part keeps its shipped
 * default; site_footer, site_faq and site_about answer their edited copies
 * while their switch is on.
 */
const EDITED = { site_footer: ['editedFooter', EDITED_FOOTER], site_faq: ['editedFaq', EDITED_FAQ], site_about: ['editedAbout', EDITED_ABOUT] };

export const siteConfig = (key, state = {}) => {
  const [flag, data] = EDITED[key] ?? [];
  return flag && state.switches?.[flag] ? { key, data } : { key, data: null };
};
