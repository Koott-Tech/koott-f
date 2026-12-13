'use client';

/**
 * The ⋮ menu on an upcoming session's card (story 3.7; Figma 10229:16475 "More",
 * 10229:16659): Add to calendar, Reschedule, Change therapist, Cancel Booking.
 * A react-aria MenuTrigger, so it opens and closes by keyboard (Enter, Space, the
 * arrows, Escape) and by touch, and its popover portals to the page's 12 Dec root.
 *
 *   Add to calendar ›   a submenu: Apple / Outlook (.ics) and Google Calendar, the
 *                       same server calls as before (useCalendarActions)
 *   Reschedule, Change therapist, Cancel Booking
 *                       `onChange(key)`: until 5.2's sheet lands, the page sends each
 *                       to where the 24-hour rules live today (/dashboard)
 *
 * Session details uses it first; My sessions' next card and Account (3.5) put it in
 * SessionCard's `menu` slot too, and 5.2 swaps `onChange` for its sheet.
 */

import { Menu, MenuItem, MenuTrigger, Popover, SubmenuTrigger } from 'react-aria-components';
import { Icon } from '@/components/primitives/Icon';
import { IconButton } from '@/components/primitives/IconButton';
import styles from './SessionMenu.module.css';

export const SESSION_MENU_LABEL = 'Session options';

export function SessionMenu({ calendar, onChange, onOpenChange }) {
  return (
    <MenuTrigger onOpenChange={onOpenChange}>
      <IconButton icon="dots-vertical" aria-label={SESSION_MENU_LABEL} size="sm" className={styles.trigger} />
      <Popover placement="bottom end" offset={4} className={styles.popover}>
        <Menu aria-label={SESSION_MENU_LABEL} className={styles.menu} onAction={(key) => onChange?.(String(key))}>
          <SubmenuTrigger>
            <MenuItem id="calendar" textValue="Add to calendar" className={styles.item}>
              <Icon name="calendar-plus-01" size={16} tone="current" />
              <span className={styles.text}>Add to calendar</span>
              <Icon name="chevron-right" size={16} tone="current" className={styles.more} />
            </MenuItem>
            <Popover placement="bottom end" offset={-8} className={styles.popover}>
              <Menu
                aria-label="Add to calendar"
                className={styles.menu}
                onAction={(key) => (key === 'ics' ? calendar?.ics() : calendar?.google())}
              >
                <MenuItem id="ics" textValue="Apple / Outlook (.ics)" className={styles.item}>
                  <Icon name="calendar-plus-01" size={16} tone="current" />
                  <span className={styles.text}>Apple / Outlook (.ics)</span>
                </MenuItem>
                <MenuItem id="google" textValue="Google Calendar" className={styles.item}>
                  <Icon name="calendar-plus-01" size={16} tone="current" />
                  <span className={styles.text}>Google Calendar</span>
                </MenuItem>
              </Menu>
            </Popover>
          </SubmenuTrigger>
          <MenuItem id="reschedule" textValue="Reschedule" className={styles.item}>
            <Icon name="clock-refresh" size={16} tone="current" />
            <span className={styles.text}>Reschedule</span>
          </MenuItem>
          <MenuItem id="change-therapist" textValue="Change therapist" className={styles.item}>
            <Icon name="credit-card-refresh" size={16} tone="current" />
            <span className={styles.text}>Change therapist</span>
          </MenuItem>
          <MenuItem id="cancel" textValue="Cancel Booking" className={`${styles.item} ${styles.quiet}`}>
            <Icon name="x-close" size={16} tone="current" />
            <span className={styles.text}>Cancel Booking</span>
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

export default SessionMenu;
