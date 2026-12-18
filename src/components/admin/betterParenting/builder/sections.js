/**
 * The Better Parenting builder's sections (story 16.3c): the Page Elements
 * list and each section editor's words, fields and lists, as
 * BetterParentingPageBuilder.jsx had them (cms/builder/SectionEditor.jsx draws
 * them). The old list's emojis are Remix icons; the words are unchanged.
 */
import {
  RiImageLine,
  RiLayoutGridLine,
  RiLayoutTopLine,
  RiPuzzleLine,
  RiQuestionLine,
  RiSearchLine,
  RiSparkling2Line,
  RiStackLine,
  RiStarLine,
  RiVideoLine,
} from '@remixicon/react';
import { CARD_COLORS, CARD_ICONS, MAX_FAQS, POSITIONS } from '@/components/admin/cms/builder/builderForm';

/** Page Elements, in the old order (the therapists heading opens from the preview only). */
export const BETTER_PARENTING_ELEMENTS = [
  { id: 'hero', label: 'Hero Section', icon: RiLayoutTopLine },
  { id: 'benefits', label: 'Benefits', icon: RiSparkling2Line },
  { id: 'types', label: 'Therapy Types', icon: RiStackLine },
  { id: 'condition_boxes', label: 'Condition Boxes', icon: RiLayoutGridLine },
  { id: 'faqs', label: 'FAQs', icon: RiQuestionLine },
  { id: 'images', label: 'Images', icon: RiImageLine },
  { id: 'videos', label: 'Video Reviews', icon: RiVideoLine },
  { id: 'reviews', label: 'Text Reviews', icon: RiStarLine },
  { id: 'info_cards', label: 'Info Cards', icon: RiPuzzleLine },
  { id: 'seo', label: 'SEO Settings', icon: RiSearchLine },
];

const TITLE = { kind: 'text', key: 'title', label: 'Title' };
const DESCRIPTION = (rows) => ({ kind: 'long', key: 'description', label: 'Description', rows });

/** The section editors (seo has its own: SeoSection with BETTER_PARENTING_SEO). */
export const BETTER_PARENTING_SECTIONS = {
  therapists: {
    title: 'Edit Therapists Section Heading',
    fields: [{ kind: 'text', key: 'therapists_heading', label: 'Heading', placeholder: 'Your journey to a happier, calmer home begins here.' }],
  },
  info_cards: {
    title: 'Edit Info Cards',
    add: { label: 'Add Card', at: 'end' },
    list: {
      key: 'info_cards',
      row: 'Card',
      removable: true,
      fields: [
        TITLE,
        DESCRIPTION(3),
        { kind: 'select', key: 'icon', label: 'Icon', options: CARD_ICONS },
        { kind: 'select', key: 'iconColor', label: 'Icon Color', options: CARD_COLORS },
        { kind: 'text', key: 'cta', label: 'CTA' },
        { kind: 'link', label: 'CTA Link (URL)', placeholder: 'e.g., /better-parenting or /counselling', help: 'Used as anchor href for the button' },
      ],
    },
  },
  hero: {
    title: 'Edit Hero Section',
    fields: [
      { kind: 'text', key: 'hero_title', label: 'Hero Title' },
      { kind: 'long', key: 'hero_subtext', label: 'Hero Subtext', rows: 3 },
      { kind: 'image', key: 'hero_image_url', label: 'Hero Image', imageType: 'hero' },
    ],
  },
  benefits: {
    title: 'Edit Benefits',
    add: { label: 'Add Benefit', at: 'header' },
    fields: [
      { kind: 'text', key: 'benefits_title', label: 'Section Title' },
      { kind: 'image', key: 'benefits_image_url', label: 'Benefits Section Image', imageType: 'benefits' },
    ],
    list: {
      key: 'benefits',
      row: 'Benefit',
      removable: true,
      fields: [TITLE, { kind: 'text', key: 'iconUrl', label: 'Icon URL', type: 'url' }, DESCRIPTION(2)],
    },
  },
  condition_boxes: {
    title: 'Edit Condition Boxes',
    list: {
      key: 'condition_boxes',
      row: 'Box',
      fields: [TITLE, DESCRIPTION(2), { kind: 'text', key: 'link', label: 'Link URL', placeholder: 'e.g., /counselling/anxiety-sadness' }],
    },
  },
  types: {
    title: 'Edit Sections',
    add: { label: 'Add Item', at: 'header' },
    fields: [
      { kind: 'text', key: 'types_title', label: 'Section Title' },
      { kind: 'image', key: 'right_image_url', label: 'Types Section Image', imageType: 'types' },
    ],
    list: { key: 'types', row: 'Item', removable: true, fields: [TITLE, DESCRIPTION(3)] },
  },
  faqs: {
    title: 'Edit FAQs',
    intro: 'Add up to 8 FAQs (no section headings will be shown)',
    add: { label: 'Add FAQ', at: 'end' },
    list: {
      key: 'faqs',
      row: 'FAQ',
      level: 5,
      removable: true,
      max: MAX_FAQS,
      fullNotes: ['Maximum 8 FAQs reached'],
      fields: [{ kind: 'text', key: 'question', label: 'Question' }, { kind: 'long', key: 'answer', label: 'Answer', rows: 3 }],
    },
  },
  videos: {
    title: 'Video Reviews',
    add: { label: 'Add Video', at: 'header' },
    fields: [
      { kind: 'text', key: 'videos_heading', label: 'Section Heading' },
      { kind: 'text', key: 'videos_subheading', label: 'Section Subheading' },
      { kind: 'number-select', key: 'videos_featured_index', label: 'Featured Position (0-4)', options: POSITIONS.map((p) => ({ value: p, label: String(p) })) },
    ],
    list: {
      key: 'videos',
      row: 'Video',
      removable: true,
      fields: [
        TITLE,
        { kind: 'text', key: 'url', label: 'Video URL', placeholder: 'https://... (YouTube/Vimeo/MP4)' },
        { kind: 'image', key: 'thumbnailUrl', label: 'Thumbnail Image', imageType: 'video-thumb' },
        { kind: 'position', key: 'position', label: 'Position (0-4)', help: 'Position in the video carousel (0=left, 2=middle, 4=right)' },
      ],
    },
  },
  reviews: {
    title: 'Text Reviews',
    add: { label: 'Add Review', at: 'header' },
    fields: [{ kind: 'text', key: 'reviews_heading', label: 'Section Heading', placeholder: 'What parents say' }],
    list: {
      key: 'reviews',
      row: 'Review',
      removable: true,
      fields: [
        { kind: 'text', key: 'author', label: 'Author' },
        { kind: 'image', key: 'avatarUrl', label: 'Avatar Image', imageType: (i) => `review-${i}` },
        { kind: 'long', key: 'text', label: 'Text', rows: 3 },
      ],
    },
  },
  images: {
    title: 'Edit Images',
    fields: [
      { kind: 'image', key: 'benefits_image_url', label: 'Benefits Section Image', imageType: 'benefits' },
      { kind: 'image', key: 'right_image_url', label: 'Right Image', imageType: 'right' },
      { kind: 'image', key: 'mobile_image_url', label: 'Mobile Image', imageType: 'mobile' },
    ],
  },
};

/** What the SEO editor words its own way here. */
export const BETTER_PARENTING_SEO = {
  seoTitle: 'e.g., Better Parenting Support - MyKoott',
  keywords: 'e.g., parenting support, child behavior, family counseling',
  ogDescriptionRows: 3,
  urlType: 'text',
  robots: [
    'Index, Follow (Default - Allow search engines)',
    "Noindex, Follow (Don't index, but follow links)",
    "Index, Nofollow (Index, but don't follow links)",
    "Noindex, Nofollow (Don't index or follow)",
  ],
  serviceType: 'e.g., Parenting Counseling, Family Therapy',
  blogTeaser: { tagPlaceholder: 'e.g., parenting' },
};
