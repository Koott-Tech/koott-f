'use client';

import clsx from 'clsx';
import { Tab as AriaTab, TabList as AriaTabList, TabPanel as AriaTabPanel, Tabs as AriaTabs } from 'react-aria-components';
import styles from './Tabs.module.css';

/**
 * Underline tabs (story 1.3; react-aria `Tabs`). One Tab stop on the list; the
 * arrow keys move between tabs. When a tab filters content, keep it in the URL
 * (`?tab=`, EX-11): pass selectedKey / onSelectionChange.
 *
 *   <Tabs defaultSelectedKey="about">
 *     <TabList aria-label="Therapist">
 *       <Tab id="about">About</Tab>
 *       <Tab id="reviews">Reviews</Tab>
 *     </TabList>
 *     <TabPanel id="about">…</TabPanel>
 *     <TabPanel id="reviews">…</TabPanel>
 *   </Tabs>
 */
export function Tabs({ className, ...rest }) {
  return <AriaTabs className={clsx(styles.tabs, className)} {...rest} />;
}

export function TabList({ className, ...rest }) {
  return <AriaTabList className={clsx(styles.list, className)} {...rest} />;
}

export function Tab({ className, ...rest }) {
  return <AriaTab className={clsx(styles.tab, className)} {...rest} />;
}

export function TabPanel({ className, ...rest }) {
  return <AriaTabPanel className={clsx(styles.panel, className)} {...rest} />;
}

export default Tabs;
