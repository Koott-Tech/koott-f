'use client';

/**
 * Upcoming / Past on /event-list (story 6.3 requirement 4; Figma Tabs 10358:7672):
 * the Segmented primitive (react-aria Tabs). The choice stays in the address
 * with router.replace (`?tab=past`; Upcoming is the bare /event-list), without a
 * reload or a scroll. The server draws both lists; the tab shows one.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Segment, Segmented, SegmentedList } from '@/components/primitives/Segmented';
import { TabPanel } from '@/components/primitives/Tabs';
import { eventsHref } from '@/lib/wixPaths';
import styles from './Events.module.css';

export const eventsTabHref = eventsHref;

export function EventsTabs({ tab: initialTab = 'upcoming', labels, upcoming, past }) {
  const router = useRouter();
  const [tab, setTab] = useState(initialTab === 'past' ? 'past' : 'upcoming');
  const choose = (key) => {
    const next = key === 'past' ? 'past' : 'upcoming';
    if (next === tab) return;
    setTab(next);
    router.replace(eventsTabHref(next), { scroll: false });
  };
  return (
    <Segmented selectedKey={tab} onSelectionChange={choose} className={styles.tabsWrap}>
      <SegmentedList aria-label={labels.tabsLabel} className={styles.tabs}>
        <Segment id="upcoming" className={styles.tab} thumbClassName={styles.tabThumb}>{labels.upcoming}</Segment>
        <Segment id="past" className={styles.tab} thumbClassName={styles.tabThumb}>{labels.past}</Segment>
      </SegmentedList>
      <TabPanel id="upcoming" className={styles.panel}>{upcoming}</TabPanel>
      <TabPanel id="past" className={styles.panel}>{past}</TabPanel>
    </Segmented>
  );
}

export default EventsTabs;
