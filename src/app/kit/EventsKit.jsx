/* Story 6.3: the careers and events parts with sample words, on the service
   pages' base inside data-k-skin="dec12": HubHero's warm look, ShapeCardGrid's
   careers look, JobList (and JobTags), PillLink's sizes and PillButton, the
   events hero's PosterStack, EventCover (the card's made cover, each tone),
   and EventTimeline with a poster card, a made-cover card and a cancelled one. */
import { EventCover, COVER_TONES } from '@/components/sections/EventCover';
import { EventTimeline } from '@/components/sections/EventTimeline';
import { HubHero } from '@/components/sections/HubHero';
import { JobList, JobTags } from '@/components/sections/JobList';
import { PillButton, PillLink } from '@/components/sections/PillLink';
import { PosterStack } from '@/components/sections/PosterStack';
import { ShapeCardGrid } from '@/components/sections/ShapeCardGrid';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import styles from './kit.module.css';

const JOBS = [
  { slug: 'kit-role-1', title: 'A clinical role (example)', tags: [{ label: 'Clinical', tone: 'team' }, { label: 'Full-time', tone: 'plain' }, { label: 'Remote', tone: 'plain' }] },
  { slug: 'kit-role-2', title: 'A role with no team (example)', tags: [{ label: 'Part-time', tone: 'plain' }] },
];

const LABELS = { moreInfo: 'More info', details: 'Details', place: 'Google Meet', by: 'By', organiser: 'Events by Koott' };
const DAYS = [
  { key: 'kit-day-1', dayMonth: 'Sat, 12 Apr', weekday: 'Saturday', events: [{ slug: 'kit-event-1', href: '#events-parts', title: 'An event with a poster (example)', poster: '/design/events/poster-marital-conflict.webp', time: '7:00 pm', host: { name: 'A host (example)', photo: '/design/service/aswathy.webp' }, place: 'Google Meet' }] },
  { key: 'kit-day-2', dayMonth: 'Sat, 26 Apr', weekday: 'Saturday', events: [{ slug: 'kit-event-2', href: '#events-parts', title: 'An event with no poster (example)', poster: null, cover: { tone: 'cream', art: 'love' }, time: '7:00 pm', host: null, place: 'Google Meet' }] },
  { key: 'kit-day-3', dayMonth: 'Sat, 10 May', weekday: 'Saturday', events: [{ slug: 'kit-event-3', href: '#events-parts', title: 'A cancelled event (example)', poster: null, cover: { tone: 'violet', art: 'parenting' }, status: 'Cancelled', cancelled: true, host: null, place: 'Google Meet' }] },
];

export function EventsKit() {
  return (
    <section className={styles.servicePageKit} id="events-parts" aria-label="Careers and events parts" data-testid="events-parts-kit">
      <div className={base.root} data-k-skin="dec12">
        <HubHero
          tone="warm"
          headingLevel={2}
          titleId="kit-careers-hero-title"
          title="A careers headline (example)"
          lead="A line under it."
          art={{ src: '/design/careers/team.webp', alt: '', position: '37.85% 50%' }}
        >
          <PillButton size="lg">A pill button (example)</PillButton>
        </HubHero>
        <ShapeCardGrid look="careers" title="Careers cards (example)" items={[{ title: 'One', body: 'A line.' }, { title: 'Two', body: 'A line.' }, { title: 'Three', body: 'A line.' }]} />
        <div className={styles.eventsKitColumn}>
          <JobList jobs={JOBS} />
          <JobTags tags={JOBS[0].tags} />
          <PillLink href="#events-parts" size="sm">A small pill (example)</PillLink>
          <PillLink href="#events-parts" tone="outline" size="lg">An outline pill (example)</PillLink>
          <PillLink href="#events-parts" tone="lime" full size="lg">A full lime pill (example)</PillLink>
        </div>
        <div className={styles.eventsKitHero}>
          <PosterStack />
        </div>
        <div className={styles.eventsKitColumn}>
          {COVER_TONES.slice(0, 2).map((tone) => <EventCover key={tone} title={`A made cover, ${tone} (example)`} tone={tone} art={tone === 'violet' ? 'parenting' : 'love'} />)}
          <EventTimeline days={DAYS} labels={LABELS} />
        </div>
      </div>
    </section>
  );
}

export default EventsKit;
