'use client';

import clsx from 'clsx';
import {
  Tab as AriaTab, TabList as AriaTabList, Tabs as AriaTabs,
  SelectionIndicator, composeRenderProps,
} from 'react-aria-components';
import { canSlide } from '@/lib/canSlide';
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
 *
 * Motion (D7b, MO2 gap 19): the white pill is a thumb (react-aria
 * SelectionIndicator) that slides from the old segment to the new one
 * (`translate` over 200 ms). Segment props: `thumbClassName` restyles the thumb
 * (the chosen look lives on it, not on the segment); `thumb={false}` leaves it
 * out for a list that paints its own chosen item (careers' chips).
 */
export function Segmented({ className, ...rest }) {
  return <AriaTabs className={clsx(styles.segmented, className)} {...rest} />;
}

export function SegmentedList({ fullWidth = false, className, ...rest }) {
  return <AriaTabList className={clsx(styles.track, fullWidth && styles.full, className)} {...rest} />;
}

export function Segment({ className, thumb = true, thumbClassName, children, ...rest }) {
  const slide = thumb && canSlide();
  return (
    <AriaTab className={clsx(styles.segment, slide && styles.hasThumb, className)} {...rest}>
      {composeRenderProps(children, (c) => (
        <>
          {slide ? <SelectionIndicator className={clsx(styles.thumb, thumbClassName)} /> : null}
          {c}
        </>
      ))}
    </AriaTab>
  );
}

export default Segmented;
