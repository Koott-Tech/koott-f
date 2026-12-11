'use client';

import clsx from 'clsx';
import { Tab as AriaTab, TabList as AriaTabList, Tabs as AriaTabs } from 'react-aria-components';
import styles from './Segmented.module.css';

/**
 * A segmented control (story 1.3): a quiet pill track whose selected item is a
 * white pill. Behaviour is react-aria `Tabs` (arrow keys, one Tab stop), so it
 * switches panels like Tabs; use TabPanel from Tabs for the content.
 *
 *   <Segmented defaultSelectedKey="upcoming">
 *     <SegmentedList aria-label="Sessions">
 *       <Segment id="upcoming">Upcoming</Segment>
 *       <Segment id="past">Past</Segment>
 *     </SegmentedList>
 *     <TabPanel id="upcoming">…</TabPanel>
 *   </Segmented>
 */
export function Segmented({ className, ...rest }) {
  return <AriaTabs className={clsx(styles.segmented, className)} {...rest} />;
}

export function SegmentedList({ fullWidth = false, className, ...rest }) {
  return <AriaTabList className={clsx(styles.track, fullWidth && styles.full, className)} {...rest} />;
}

export function Segment({ className, ...rest }) {
  return <AriaTab className={clsx(styles.segment, className)} {...rest} />;
}

export default Segmented;
