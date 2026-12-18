/**
 * The Assessment page builder's sections (story 16.3c): the Page Elements
 * list and each section editor's words, fields and lists, as
 * AssessmentsPageBuilder.jsx had them (cms/builder/SectionEditor.jsx draws
 * them; Assigned Doctors has its own part, AssignedDoctors.jsx). The old
 * list's emojis are Remix icons; the words are unchanged.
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
  RiStethoscopeLine,
  RiVideoLine,
} from '@remixicon/react';
import { CARD_COLORS, CARD_ICONS, MAX_FAQS } from '@/components/admin/cms/builder/builderForm';

/** Page Elements, in the old order (the therapists heading opens from the preview only). */
export const ASSESSMENT_ELEMENTS = [
  { id: 'hero', label: 'Hero Section', icon: RiLayoutTopLine },
  { id: 'assigned_doctors', label: 'Assigned Doctors', icon: RiStethoscopeLine },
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

/** The section editors (seo has SeoSection with ASSESSMENT_SEO; assigned_doctors has AssignedDoctors). */
export const ASSESSMENT_SECTIONS = {
  hero: {
    title: 'Edit Hero Section',
    fields: [
      { kind: 'text', key: 'hero_title', label: 'Hero Title' },
      { kind: 'long', key: 'hero_subtext', label: 'Hero Subtext', rows: 3 },
      {
        kind: 'text',
        key: 'hero_cta_text',
        label: 'Hero CTA Text (e.g., "Start Child Anxiety Counselling Online Today")',
        placeholder: 'Optional: Add a call-to-action text below the features',
      },
      { kind: 'text', key: 'hero_point_1', label: 'Hero Bullet 1' },
      { kind: 'text', key: 'hero_point_2', label: 'Hero Bullet 2' },
      { kind: 'text', key: 'hero_point_3', label: 'Hero Bullet 3' },
      { kind: 'image', key: 'hero_image_url', label: 'Hero Image', imageType: 'hero' },
    ],
  },
  therapists: {
    title: 'Edit Therapists Section',
    fields: [
      {
        kind: 'text',
        key: 'therapists_heading',
        label: 'Therapists Heading (appears above doctor cards)',
        placeholder: 'Your journey to a happier, calmer home begins here.',
      },
    ],
  },
  benefits: {
    title: 'Edit Benefits',
    add: { label: 'Add Benefit', at: 'header' },
    fields: [
      {
        kind: 'text',
        key: 'benefits_title',
        label: 'Section Title (e.g., "Understanding Worry and Anxiety in Kids")',
        placeholder: 'Benefits Section Title',
      },
      { kind: 'image', key: 'benefits_image_url', label: 'Benefits Section Image', imageType: 'benefits' },
    ],
    list: {
      key: 'benefits',
      row: 'Benefit',
      removable: true,
      fields: [TITLE, { kind: 'text', key: 'iconUrl', label: 'Icon URL', type: 'url' }, DESCRIPTION(2)],
    },
  },
  types: {
    title: 'Edit Therapy Types',
    add: { label: 'Add Type', at: 'header' },
    fields: [
      { kind: 'text', key: 'types_title', label: 'Section Title', placeholder: 'e.g., Types of Therapy' },
      { kind: 'image', key: 'right_image_url', label: 'Types Section Image', imageType: 'types' },
    ],
    list: { key: 'types', row: 'Type', removable: true, fields: [TITLE, DESCRIPTION(3)] },
  },
  condition_boxes: {
    title: 'Edit Condition Boxes',
    list: {
      key: 'condition_boxes',
      row: 'Box',
      fields: [TITLE, DESCRIPTION(2), { kind: 'text', key: 'link', label: 'Link URL', placeholder: 'e.g., /assessments/spence-anxiety-scale' }],
    },
  },
  info_cards: {
    title: 'Edit Info Cards',
    list: {
      key: 'info_cards',
      fields: [
        TITLE,
        DESCRIPTION(3),
        { kind: 'select', key: 'icon', label: 'Icon', options: CARD_ICONS },
        { kind: 'select', key: 'iconColor', label: 'Icon Color', options: CARD_COLORS },
        { kind: 'text', key: 'cta', label: 'CTA' },
        { kind: 'link', label: 'CTA Link (URL)', placeholder: 'e.g., /assessments or /assessments/adhd', help: 'Used as anchor href for the button' },
      ],
    },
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
      fullNotes: ['Maximum 8 FAQs allowed', 'Maximum 8 FAQs reached'],
      fields: [{ kind: 'text', key: 'question', label: 'Question' }, { kind: 'long', key: 'answer', label: 'Answer', rows: 3 }],
    },
  },
  videos: {
    title: 'Video Reviews',
    add: { label: 'Add Video', at: 'header' },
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
      { kind: 'image', key: 'hero_image_url', label: 'Hero Image', imageType: 'hero' },
      { kind: 'image', key: 'benefits_image_url', label: 'Benefits Section Image', imageType: 'benefits' },
      { kind: 'image', key: 'right_image_url', label: 'Therapy Types Right Image', imageType: 'right' },
      { kind: 'image', key: 'left_image_url', label: 'FAQ Left Image', imageType: 'left' },
      { kind: 'image', key: 'mobile_image_url', label: 'Mobile Image', imageType: 'mobile' },
    ],
  },
};

/** What the SEO editor words its own way here. */
export const ASSESSMENT_SEO = {
  seoTitle: 'e.g., Anxiety Counselling for Children - MyKoott',
  keywords: 'e.g., child anxiety, kids assessments, therapy for children',
  ogDescriptionRows: 2,
  urlType: 'url',
  robots: [
    'Index, Follow (Default - Allow search engines)',
    'No Index, Follow (Hide from search)',
    "Index, No Follow (Show but don't follow links)",
    'No Index, No Follow (Completely hide)',
  ],
  serviceType: 'e.g., Child Anxiety Counselling, ADHD Therapy',
};
