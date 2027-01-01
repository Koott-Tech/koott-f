'use client';

/**
 * The ⋮ menu on an upcoming session (Figma 10946:10014, 1 Jan 2027): Add to calendar (a
 * submenu: Apple / Outlook .ics, Google Calendar), Reschedule, Change therapist, Cancel
 * booking.
 *
 * `locked` (10946:10768, under 24 hours) greys the three changes. They still open the
 * change sheet, which says why and offers a person.
 *
 *   <SessionMenu calendar={useCalendarActions(id)} onChange={(key) => …} locked={bool} />
 *
 * `onChange` gets 'reschedule', 'change-therapist' or 'cancel' and opens the change sheet there.
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import clsx from 'clsx';
import { Menu, MenuItem, MenuTrigger, Popover, SubmenuTrigger } from 'react-aria-components';
import { IconButton } from '@/components/primitives/IconButton';
import styles from './SessionMenu.module.css';

export const SESSION_MENU_LABEL = 'Session options';

/** A ⋮ and its card of rows; the account's own menu (Account) draws the same one. */
export function DotsMenu({ label, items, onAction, onOpenChange, children }) {
  return (
    <MenuTrigger onOpenChange={onOpenChange}>
      <IconButton icon="dots-vertical" aria-label={label} className={styles.trigger} />
      <Popover placement="bottom end" offset={4} className={styles.popover}>
        <Menu aria-label={label} className={styles.menu} onAction={(key) => onAction?.(String(key))}>
          {children}
          {items.map((it) => (
            <MenuItem key={it.id} id={it.id} textValue={it.label} className={clsx(styles.item, it.quiet && styles.quiet, it.off && styles.off)}>
              <SizedIcon name={it.icon} size={18} />
              <span className={styles.text}>{it.label}{it.off ? <span className={styles.srOnly}>, {it.off}</span> : null}</span>
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/** What a greyed row adds for a screen reader; a tap opens the whole reason. */
export const OFF_WORDS = 'not possible now, see why';

const CHANGES = [
  { id: 'reschedule', label: 'Reschedule', icon: 'clock-refresh' },
  { id: 'change-therapist', label: 'Change therapist', icon: 'user-01' },
  { id: 'cancel', label: 'Cancel booking', icon: 'x-close', quiet: true },
];

export function SessionMenu({ calendar, onChange, onOpenChange, locked = false }) {
  return (
    <DotsMenu
      label={SESSION_MENU_LABEL}
      items={locked ? CHANGES.map((it) => ({ ...it, off: OFF_WORDS })) : CHANGES}
      onAction={onChange}
      onOpenChange={onOpenChange}
    >
      <SubmenuTrigger>
        <MenuItem id="calendar" textValue="Add to calendar" className={styles.item}>
          <SizedIcon name="calendar-plus-01" size={18} />
          <span className={styles.text}>Add to calendar</span>
        </MenuItem>
        <Popover placement="bottom end" offset={-8} className={styles.popover}>
          <Menu
            aria-label="Add to calendar"
            className={styles.menu}
            onAction={(key) => (key === 'ics' ? calendar?.ics() : calendar?.google())}
          >
            <MenuItem id="ics" textValue="Apple / Outlook (.ics)" className={styles.item}>
              <SizedIcon name="calendar-plus-01" size={18} />
              <span className={styles.text}>Apple / Outlook (.ics)</span>
            </MenuItem>
            <MenuItem id="google" textValue="Google Calendar" className={styles.item}>
              <SizedIcon name="calendar-plus-01" size={18} />
              <span className={styles.text}>Google Calendar</span>
            </MenuItem>
          </Menu>
        </Popover>
      </SubmenuTrigger>
    </DotsMenu>
  );
}

export default SessionMenu;
