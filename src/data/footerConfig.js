/**
 * Default footer configuration: the SEO doc's footer (18 Dec, section 2) in the
 * Figma footer's places (10639:9591 → 10641:9783; D1.3, FT1).
 *
 * Every link comes from components/site/sitePages (one list, shared with the
 * menu): `{ label, href, live }`. A link whose page is not live yet stays in
 * this list and is drawn disabled, with its tag or "Soon" (footerContent, D11.16).
 * The Locations links carry Figma's tag ("Live", "Soon"; D11.6).
 *
 * This is the shape stored in the CMS under `cms.key = 'site_footer'` (the
 * admin "Pages → Footer" editor). The component prefers whatever the CMS
 * returns and falls back to this, so the footer is correct before the fetch
 * resolves, when the backend is unreachable, and before anyone has saved a
 * config at all.
 *
 *   columns         the link sections (Experts, Services, Locations, Treatment
 *                   approaches, Conditions, Resources)
 *   lowerColumns[0] About Koott;  lowerColumns[1] Links (the policies), whose
 *                   last three sit in the bottom row (FT1)
 *
 * Re-seed the CMS after changing this file:
 *   (koott-b) node scripts/footer/exportFooterDefault.js
 *             node scripts/seedFooterConfig.js --force
 */

import { SUPPORT_EMAIL, SUPPORT_PHONE_INTL, whatsappUrl } from '@/lib/contact';
import { page } from '@/components/site/sitePages';

const tagged = (link, tag) => ({ ...link, tag });

/** The three policies kept in the bottom row (FT1), by label. */
export const BOTTOM_POLICY_LABELS = ['Clinical Report Release Policy', 'Minor Reporting Policy', 'Information & Security Policy'];

export const DEFAULT_FOOTER = {
  brand: {
    company: 'Koott Care Pvt. Ltd.',
    address: ['Mini Bypass Road, Puthiyara', 'Kozhikode, Kerala 673004'],
    email: SUPPORT_EMAIL,
    phone: SUPPORT_PHONE_INTL,
    // The same number the floating WhatsApp button uses (lib/contact).
    whatsapp: whatsappUrl(),
  },

  columns: [
    {
      heading: 'Experts',
      links: [
        page('consultantPsychologist', 'Consultant Psychologist'),
        page('clinicalPsychologist', 'Clinical Psychologist'),
        page('coupleTherapist', 'Couple Therapist'),
        page('psychiatrists', 'Psychiatrists'),
        page('sexIntimacySpecialist', 'Sex & Intimacy Specialist'),
        page('childPsychologists', 'Child Psychologists'),
        page('parentingSpecialists', 'Parenting Specialists'),
        page('geriatricSpecialist', 'Geriatric (Elderly) Specialist'),
      ],
    },
    {
      heading: 'Services',
      links: [
        page('individualTherapy', 'Individual Therapy'),
        page('coupleTherapy', 'Couple Therapy'),
        page('psychiatryCare', 'Psychiatry Care'),
        page('childTeenCare', 'Child & Teen Care'),
        page('sexualCare', 'Sexual Care'),
        page('parentingSupport', 'Parenting Support'),
        page('elderlyCare', 'Elderly Care'),
        page('assessments', 'Psychological Assessments'),
      ],
    },
    {
      heading: 'Locations',
      links: [
        // D11.6, Figma 10707:12835: Calicut "Live", Kochi "Soon" (copy review), then
        // the hub as "View all locations"; the view draws them under Offline / Online.
        // D11.16: the city pages are online-only, so under Offline both are disabled
        // (no in-person page yet); Calicut keeps Figma's "Live" (the centre is open).
        tagged(page('calicutOffline', 'Calicut'), 'Live'),
        tagged(page('kochiOffline', 'Kochi'), 'Soon'),
        page('locations', 'View all locations'),
      ],
    },
    {
      heading: 'Treatment Approaches',
      links: [
        page('evidenceBased', 'Evidence-Based Psychotherapy'),
        page('traumaInformed', 'Trauma-Informed & Trauma-Focused Care'),
        page('psychodynamic', 'Psychodynamic & Integrative Approaches'),
        page('mindfulness', 'Mindfulness & Body-Based Approaches'),
        page('creative', 'Creative & Expressive Therapies'),
      ],
    },
    {
      heading: 'Conditions',
      links: [
        page('anxiety', 'Anxiety'),
        page('depression', 'Depression'),
        page('adultAdhd', 'Adult ADHD'),
        page('trauma', 'Trauma'),
        page('addictions', 'Addictions'),
        page('personalityDisorder', 'Personality Disorder'),
        page('womensHealth', "Women's health"),
        page('conditions', 'View more'),
      ],
    },
    {
      heading: 'Resources',
      links: [
        page('contentLibrary', 'Content Library'),
        page('articles', 'Articles'),
        page('videos', 'Videos'),
        page('freeAssessments', 'Free Assessments'), // D11.16: no free page yet (disabled)
        page('supportKit', 'Support Kit'),
      ],
    },
  ],

  lowerColumns: [
    {
      heading: 'About Koott',
      links: [
        page('about', 'About Us'),
        page('pricing', 'Pricing'),
        page('events', 'Events'),
        page('careers', 'Careers'),
        page('contact', 'Contact us'),
        page('faq', 'FAQ’s'),
      ],
    },
    {
      heading: 'Links',
      links: [
        page('therapyAgreement', 'Therapy Agreement'),
        page('refundPolicy', 'Refund Policy'),
        page('privacyPolicy', 'Privacy Policy'),
        page('terms', 'Terms & Conditions'),
        // The bottom row's three (FT1). D11.16: none has a page of its own (they went
        // to the Privacy Policy and the Therapy Agreement), so they are disabled.
        page('clinicalReportPolicy', BOTTOM_POLICY_LABELS[0]),
        page('minorReportingPolicy', BOTTOM_POLICY_LABELS[1]),
        page('informationSecurityPolicy', BOTTOM_POLICY_LABELS[2]),
      ],
    },
  ],

  // Figma draws no Join us; it shows only when its address differs from Careers'.
  join: { label: 'Join us', href: '/jobs' },

  socials: [
    { icon: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/koott.in/' },
    { icon: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/koott.in/' },
    { icon: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@koott' },
    { icon: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/company/koott-in/' },
  ],

  // D11.6: Figma's footer words (10707:12963–12971); copy review before production.
  copyright: '© Copyright 2026 Koott. All Rights Reserved.',
  // The HTML sitemap page (D6.4b); the XML for search engines stays at /sitemap.xml.
  sitemap: page('sitemap', 'Sitemap'),

  crisis:
    'If you or someone you know is experiencing at-risk behaviors or safety concerns, or any other '
    + 'life-threatening extreme-case issues or critical mental health situation, contact a helpline or '
    + 'go to the nearest hospital or extreme-case support room. Having a close family member or friend '
    + 'with you for support can be invaluable during this time.',

  helpline: 'For extreme-case mental health support, please call the national Tele MANAS helpline at 1-800-891-4416.',

  marks: [
    { icon: 'hipaa', label: 'HIPAA' },
    { icon: 'certified', label: 'CERTIFIED' },
  ],
};

/**
 * Merge a stored config over the defaults. Only whole top-level sections are
 * replaced, so a CMS entry that sets just `columns` keeps the shipped brand
 * block, legal text and marks rather than blanking them.
 */
export function mergeFooterConfig(stored) {
  if (!stored || typeof stored !== 'object') return DEFAULT_FOOTER;
  const out = { ...DEFAULT_FOOTER };
  for (const key of Object.keys(DEFAULT_FOOTER)) {
    const v = stored[key];
    if (v === undefined || v === null) continue;
    if (Array.isArray(v) && v.length === 0) continue;   // never blank a section
    out[key] = v;
  }
  return out;
}

export default DEFAULT_FOOTER;
