'use client';

import { ServicePage } from '@/components/templates/ServicePage';
import styles from './kit.module.css';

/* Story 7.1: the service pages' sections, drawn once each through the
   ServicePage template (its own data-k-skin="dec12" root) with sample words,
   every section kind and every text block kind. e2e/journeys/kit.journey.mjs
   checks them at 390 and 1280. The hero's h1 is the kit's second; the kit is
   noindex. */

const ROW = (id, first, last, designation) => ({
  row: { id, first_name: first, last_name: last, name: `${first} ${last}`, designation, price: 1300, experience_years: 7, languages: ['Malayalam', 'English'] },
  nextAt: null,
  slotsOnDay: null,
});

export const KIT_SERVICE_SECTIONS = [
  {
    kind: 'hero',
    props: {
      variant: 'condition',
      breadcrumb: [{ label: 'Individual' }, { label: 'Anxiety' }],
      eyebrow: 'Online anxiety therapy (example)',
      title: 'Service page hero (example)',
      subtitle: 'A line under the heading.',
      verifier: { name: 'Shuhaima Hanna Katti', role: 'Health Psychologist', photo: '/design/service/verifier.webp' },
      actions: [
        { label: 'Book Now', href: '#service-page-parts', tone: 'dark' },
        { label: 'Whatsapp Us', href: 'https://wa.me/918606040400', tone: 'light', external: true },
      ],
      media: { kind: 'video', src: '/design/service/video.webp', title: 'A video still (example)' },
    },
  },
  { kind: 'stats', props: { items: [{ value: '9/10', label: 'Clients feel understood.' }, { value: '92%', label: 'Better sleep.' }, { value: '2x', label: 'Clients advance.' }, { value: '4.9', label: 'Star rating.' }] } },
  { kind: 'therapists', props: { eyebrow: 'We made it easy for you to choose.', title: 'Therapist row (example)', therapists: [ROW('kit-sp-1', 'Anjali', 'Thomas', 'Psychologist'), ROW('kit-sp-2', 'Joseph', 'Kurian', 'Psychologist')], moreHref: '#service-page-parts', moreLabel: 'View More' } },
  { kind: 'steps', props: { title: 'Steps (example)', subtitle: 'Four steps.', video: { src: '/design/service/video-how.webp', title: 'How it works (example)' }, steps: [{ title: 'Choose', body: 'Pick a therapist.' }, { title: 'Schedule', body: 'Pick a time.' }, { title: 'Talk', body: 'Join the call.' }, { title: 'Grow', body: 'Keep going.' }] } },
  { kind: 'shapeCards', props: { title: 'Shape cards (example)', subtitle: 'Four shapes in turn.', items: [{ title: 'Circle', body: 'One.' }, { title: 'Star', body: 'Two.' }, { title: 'Half', body: 'Three.' }, { title: 'Pill', body: 'Four.' }] } },
  { kind: 'plans', props: { title: 'Plans (example)', subtitle: 'From the data.', items: [{ name: 'Individual', body: 'One person.', from: 749 }, { name: 'Couples', body: 'Two people.', from: 1699 }] } },
  { kind: 'reviews', props: { eyebrow: 'Reviews', title: 'Reviews row (example)', items: [{ quote: 'It helped.', who: 'Divya, 37 years' }, { quote: 'Kind and clear.', who: 'Arun' }, { quote: 'In Malayalam.', who: '' }] } },
  { kind: 'band', props: { tone: 'lime', title: 'Lime band (example)', text: 'A line.', action: { label: 'Book a Session', href: '#service-page-parts' } } },
  { kind: 'checklist', props: { title: 'Checklist (example)', subtitle: 'Tick what fits.', items: [{ title: 'Worry', body: 'a' }, { title: 'Sleep', body: 'b' }, { title: 'Tension', body: 'c' }], result: 'Talk to us (example).', bookHref: '#service-page-parts' } },
  { kind: 'band', props: { tone: 'sky', title: 'Sky band (example).', text: 'A line.', action: { label: 'Book a Session', href: '#service-page-parts' } } },
  {
    kind: 'text',
    props: {
      title: 'Text section (example)',
      blocks: [
        { kind: 'p', text: 'A paragraph.' },
        { kind: 'h2', text: 'A new part (example)' },
        { kind: 'h3', text: 'A sub-heading' },
        { kind: 'numbered', items: [{ title: 'One', body: 'a' }, { title: 'Two', body: 'b' }] },
        { kind: 'darkList', title: 'Dark list', intro: 'A lead line.', items: [{ title: 'Titled', body: 'a' }, { body: 'Plain' }] },
        { kind: 'quote', text: 'A pull quote.' },
        { kind: 'bio', photo: '/design/service/aswathy.webp', lines: ['Hey, meet Aswathy!', 'Clinical psychologist'], paragraphs: ['A bio.'] },
        { kind: 'tiles', items: [{ title: 'Individual', body: 'Therapy for me' }, { title: 'Couples', body: 'Therapy for us' }] },
        { kind: 'hospitals', label: 'Hospitals (example)', items: ['American Hospital Dubai', 'Rashid Hospital'] },
        { kind: 'helpline', title: 'Helplines (example)', lead: 'Reach out to:', lines: [{ label: 'Helpline:', number: '800-111' }], closing: 'Remember: you are not alone.' },
        { kind: 'link', label: 'View Therapist', href: '#service-page-parts', tone: 'dark' },
      ],
    },
  },
  { kind: 'teasers', props: { title: 'Teasers (example)', subtitle: 'Three posts.', posts: [{ title: 'A post', href: '#service-page-parts', image: null }], more: { label: 'View More', href: '#service-page-parts' } } },
  { kind: 'faq', props: { title: 'FAQ (example)', items: [{ q: 'A question?', a: 'An answer.' }, { q: 'Another?', a: ['Two', 'paragraphs.'] }] } },
  { kind: 'band', props: { tone: 'dark', title: ['Dark band', '(example)'], action: { label: 'Chat', href: 'https://wa.me/918606040400', external: true } } },
  { kind: 'hero', props: { variant: 'city', title: 'City hero (example)', subtitle: ['A line.'], verifier: { name: 'Shuhaima Hanna Katti', role: 'Health Psychologist', photo: '/design/service/verifier.webp' }, actions: [{ label: 'Book Now', href: '#service-page-parts' }], media: { kind: 'circle', src: '/design/service/kochi.webp', alt: '' } } },
];

export function ServicePageKit() {
  return (
    <section className={styles.servicePageKit} id="service-page-parts" aria-label="Service page parts" data-testid="service-page-kit">
      <ServicePage sections={KIT_SERVICE_SECTIONS} />
    </section>
  );
}

export default ServicePageKit;
