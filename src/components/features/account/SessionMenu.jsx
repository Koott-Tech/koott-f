'use client';

/**
 * The ⋮ menu on an upcoming session (Figma 10946:10014, 31 Dec): Add to calendar (a
 * submenu: Apple / Outlook .ics, Google Calendar), Reschedule, Cancel booking.
 *
 * `locked` is the reason moving and cancelling are off (10946:10768, under 24 hours):
 * both rows are then disabled and the reason sits right under them.
 *
 *   <SessionMenu calendar={useCalendarActions(id)} onChange={(key) => …} locked={reason} />
 *
 * `onChange` gets 'reschedule' or 'cancel' and opens the change sheet there.
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import clsx from 'clsx';
import { useId } from 'react';
import { Menu, MenuItem, MenuTrigger, Popover, SubmenuTrigger } from 'react-aria-components';
import { IconButton } from '@/components/primitives/IconButton';
import styles from './SessionMenu.module.css';

export const SESSION_MENU_LABEL = 'Session options';

/** A ⋮ and its card of rows; the account's own menu (Account) draws the same one. */
export function DotsMenu({ label, items, onAction, onOpenChange, disabledKeys, note, children }) {
  const noteId = useId();
  return (
    <MenuTrigger onOpenChange={onOpenChange}>
      <IconButton icon="dots-vertical" aria-label={label} className={styles.trigger} />
      <Popover placement="bottom end" offset={4} className={styles.popover}>
        <Menu aria-label={label} aria-describedby={note ? noteId : undefined} className={styles.menu} disabledKeys={disabledKeys} onAction={(key) => onAction?.(String(key))}>
          {children}
          {items.map((it) => (
            <MenuItem key={it.id} id={it.id} textValue={it.label} className={clsx(styles.item, it.quiet && styles.quiet)}>
              <SizedIcon name={it.icon} size={18} />
              <span className={styles.text}>{it.label}</span>
            </MenuItem>
          ))}
        </Menu>
        {note ? <p className={styles.note} id={noteId}>{note}</p> : null}
      </Popover>
    </MenuTrigger>
  );
}

const CHANGES = [
  { id: 'reschedule', label: 'Reschedule', icon: 'clock-refresh' },
  { id: 'cancel', label: 'Cancel booking', icon: 'x-close', quiet: true },
];

export function SessionMenu({ calendar, onChange, onOpenChange, locked = '' }) {
  return (
    <DotsMenu
      label={SESSION_MENU_LABEL}
      items={CHANGES}
      onAction={onChange}
      onOpenChange={onOpenChange}
      disabledKeys={locked ? ['reschedule', 'cancel'] : undefined}
      note={locked}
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
