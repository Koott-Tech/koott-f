/**
 * /jobs and /jobs/<slug> on the 12 Dec design (story 6.3; Figma Careers v2
 * 10312:10072). The visible lines are Figma's, word for word, except where a
 * comment says otherwise (each is on the copy-review list). The page keeps
 * live koott.in's title, description and canonical (lib/seo PAGE_SEO.careers)
 * and its visually hidden h1.
 */
import { SUPPORT_EMAIL } from '@/lib/contact';

export const CAREERS_COPY = {
  h1: 'Careers at Koott',
  heroTitle: 'Build mental health care that speaks Malayalam',
  heroLead: 'Join psychologists, counsellors and builders making therapy easier to reach, wherever Malayalis live.',
  viewRoles: 'View open roles',
  fitTitle: 'Where you could fit',
  fit: [
    { title: 'Clinical', body: 'Psychologists, counsellors and psychiatrists who see clients online.' },
    { title: 'Care team', body: 'The first voice people meet. You guide them to the right therapist on WhatsApp.' },
    { title: 'Builders', body: 'Product, design, engineering and marketing people who make it all work.' },
  ],
  rolesTitle: 'Open roles',
  /** The chips' name for screen readers (new). */
  chipsLabel: 'Teams',
  /** Story 6.3 requirement 3. */
  empty: 'No openings right now — do check back.',
  /** A team chip with no roles (new; plan H132). */
  emptyTeam: 'No openings in this team right now.',
  openTitle: 'Don’t see your role?',
  openText: 'Tell us how you’d like to help. We read every message.',
  openEmail: SUPPORT_EMAIL,
  /** Figma says "Email your CV"; it opens the application form, not an email (story 6.3 req 3). */
  openAction: 'Share your CV',
  /** The general application sheet (new). */
  openSheetText: 'Share a few details and a link to your CV. We read every application and reply by email.',
};

/** The job page (job.html on the 12 Dec look) and the apply form (today's lines, CareerDetail). */
export const JOB_COPY = {
  back: 'Careers',
  /** Read before "Careers" by screen readers only (new): the link's name is "Back to Careers". */
  backLead: 'Back to ',
  apply: 'Apply for this role',
  applyTitle: (title) => `Apply — ${title}`,
  experience: (min, max) => (max ? `${min ?? 0}–${max} years experience` : `${min ?? 0}+ years experience`),
};

/** The application form: today's fields and lines (CareerDetail's ApplyForm), now as labels. */
export const APPLY_COPY = {
  name: 'Full name',
  email: 'Email',
  phone: 'Phone',
  resume: 'Link to your résumé (Google Drive, Dropbox…)',
  linkedin: 'LinkedIn profile (optional)',
  note: 'A few lines about you (optional)',
  send: 'Send application',
  sending: 'Sending…',
  sent: 'Thank you — we have your application. Our team will get back to you by email.',
  failed: 'Could not send your application.',
  done: 'Close',
  /** The field lines (Contact's, story 6.1; the link line and the length line are new). */
  nameError: 'Enter your name.',
  emailError: 'Enter an email like name@example.com.',
  linkError: 'Enter a full link, starting with https://.',
  noteError: 'Please shorten this to 4,000 characters.',
};
