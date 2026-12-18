/**
 * /event-list on the 12 Dec design (story 6.3 requirement 4; Figma Events
 * 10355:7671): "Events by Koott" over the fanned covers, Upcoming / Past
 * (`?tab=past`, switched in place) and the dated timeline of event cards.
 *
 * Read on the server from koott-b (tag `events`, 5 minutes); only display
 * fields reach the page (lib/events/view: never a join link). Upcoming holds
 * upcoming and live events, soonest first; Past ended and cancelled ones, most
 * recent first. Each has its own empty line; a failed read shows the error
 * line with Try again. The page is live koott.in's /event-list, at that address
 * with its title, description and h1 (visually hidden) and a self canonical
 * (decision U1, story D6.1); /events and /workshops reach here by one 308
 * (next.config.mjs).
 */
import { StateBlock } from '@/components/composites/StateBlock';
import { RetryRead } from '@/components/features/blog/RetryRead';
import { EventsTabs } from '@/components/features/events/EventsTabs';
import styles from '@/components/features/events/Events.module.css';
import { EventTimeline } from '@/components/sections/EventTimeline';
import { PosterStack } from '@/components/sections/PosterStack';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { EVENTS_COPY, EVENTS_METADATA } from '@/data/eventsPage';
import { publicApi } from '@/lib/api/public';
import { groupByDay, splitEvents, toCards } from '@/lib/events/listing';
import { toEventViews } from '@/lib/events/view';

const TTL = 300;

export const metadata = EVENTS_METADATA;

/** The published events as display views, or null when koott-b fails. */
async function loadEvents() {
  try {
    const json = await publicApi.events.list({ limit: 50, revalidate: TTL });
    return toEventViews(Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : []);
  } catch {
    return null;
  }
}

function List({ views, empty, labels }) {
  if (!views.length) return <StateBlock state="empty" empty={{ icon: 'calendar-plus-01', text: empty }} />;
  return <EventTimeline days={groupByDay(toCards(views, labels))} labels={labels} />;
}

export default async function EventsPage(props) {
  const sp = (await props.searchParams) || {};
  const tab = (Array.isArray(sp.tab) ? sp.tab[0] : sp.tab) === 'past' ? 'past' : 'upcoming';
  const views = await loadEvents();
  const copy = EVENTS_COPY;
  const labels = { moreInfo: copy.moreInfo, details: copy.details, place: copy.place, by: copy.by, organiser: copy.organiser, cancelled: copy.cancelled };
  const split = views ? splitEvents(views) : null;
  const [first, ...rest] = copy.headline.split(' by ');

  return (
    <div className={base.root} data-k-skin="dec12" data-page="events">
      <h1 className={styles.visuallyHidden}>{copy.h1}</h1>
      <section className={styles.hero} aria-label={copy.headline}>
        <p className={styles.headline}>
          <span>{rest.length ? `${first} by` : copy.headline}</span>
          {rest.length ? <span>{rest.join(' by ')}</span> : null}
        </p>
        <PosterStack />
        <img className={styles.curve} src="/design/service/curve-edge.svg" alt="" width={900} height={220} style={{ width: 900, height: 220 }} />
      </section>
      <section className={styles.events} aria-label={copy.tabsLabel}>
        {split ? (
          <EventsTabs
            tab={tab}
            labels={{ tabsLabel: copy.tabsLabel, upcoming: copy.upcoming, past: copy.past }}
            upcoming={<List views={split.upcoming} empty={copy.upcomingEmpty} labels={labels} />}
            past={<List views={split.past} empty={copy.pastEmpty} labels={labels} />}
          />
        ) : (
          <div className={styles.tabsWrap}><RetryRead skeleton={<StateBlock state="loading" />} /></div>
        )}
      </section>
    </div>
  );
}
