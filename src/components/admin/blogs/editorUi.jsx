'use client';

import { Button } from '@/components/board/base/buttons/button';
import { cx } from '@/lib/board/cx';

/**
 * The blog editor's toolbar parts (story 16.3b), on BoardUI's Button: a group
 * of joined secondary buttons (BoardUI's button-group border), the pressed
 * state on the secondary button's active fill, a menu panel and its rows.
 *
 * Toolbar buttons act on mouse down and cancel it, so the rich-text editor
 * keeps its selection (as before). A keyboard press (Enter or Space: a click
 * with no pointer) runs the same command.
 */

/** Props that run `fn` on mouse down (keeping the editor's selection) and on a keyboard press. */
export function pressProps(fn) {
  return {
    onMouseDown: (e) => {
      e.preventDefault();
      e.stopPropagation();
      fn(e);
    },
    onClick: (e) => {
      if (e.detail === 0) fn(e);
    },
  };
}

/** Buttons joined into one bordered strip. */
export function ButtonGroup({ className, children, ...props }) {
  return (
    <div role="group" className={cx('inline-flex shrink-0 items-center rounded-lg shadow-xs', className)} {...props}>
      {children}
    </div>
  );
}

/** A button inside a ButtonGroup: square corners inside, one shared border between neighbours. */
export const GROUPED =
  'rounded-none border-border-button-group shadow-none -ml-px first:ml-0 first:rounded-l-lg last:rounded-r-lg focus-visible:z-10';

/** The pressed look (a format that is on, the panel that is open). */
export const PRESSED = 'bg-background-primary-active border-border-button-active';

/** An icon-only toolbar button (BoardUI secondary, small). `label` is its name and its tooltip. */
export function ToolButton({ icon, label, active = null, grouped = true, onPress, className, ...props }) {
  return (
    <Button
      variant="secondary"
      size="small"
      iconOnly
      leadingIcon={icon}
      aria-label={label}
      title={label}
      aria-pressed={active === null ? undefined : active}
      className={cx(grouped && GROUPED, active && PRESSED, className)}
      {...(onPress ? pressProps(onPress) : {})}
      {...props}
    />
  );
}

/** A thin upright line between toolbar groups. */
export function ToolDivider({ className }) {
  return <span aria-hidden className={cx('mx-1 h-6 w-px shrink-0 bg-separator-border', className)} />;
}

/** A dropdown panel (BoardUI's menu look). */
export const MENU =
  'min-w-[120px] overflow-hidden rounded-lg border border-separator-border bg-background-full py-1 shadow-lg';

/** A row in a MENU. */
export const MENU_ITEM =
  'flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-body-regular text-text-primary outline-none hover:bg-background-primary-hover focus-visible:bg-background-primary-hover aria-selected:bg-background-primary-active';

/** An option in a toolbar menu: chosen on mouse down (keeping the editor's selection) or by keyboard. */
export function MenuOption({ onChoose, selected = false, className, ...props }) {
  return <button type="button" role="option" aria-selected={selected} className={cx(MENU_ITEM, className)} {...pressProps(onChoose)} {...props} />;
}
