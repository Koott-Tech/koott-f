'use client';

import clsx from 'clsx';
import { openConsentSettings } from '@/analytics';
import styles from './SiteFooter.module.css';

/** "Cookie settings" beside the policy links: opens the cookie banner with the present choices. */
export function CookieSettings({ className }) {
  return <button type="button" className={clsx(className, styles.button)} onClick={openConsentSettings}>Cookie settings</button>;
}
