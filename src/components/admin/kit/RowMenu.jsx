'use client';

/**
 * RowMenu: a row's ⋮ actions menu on BoardUI parts (story 16.2), replacing
 * components/ui/dropdown-menu (Radix) on the finance and psychologist pages
 * with the same names, so a page changes only its import:
 *
 *   <DropdownMenu>                       (open / onOpenChange optional)
 *     <DropdownMenuTrigger asChild>
 *       <Button variant="ghost" size="small" iconOnly leadingIcon={RiMore2Fill} aria-label="More actions" />
 *     </DropdownMenuTrigger>
 *     <DropdownMenuContent align="end" className="w-48">
 *       <DropdownMenuItem onClick={view}>View</DropdownMenuItem>
 *       <DropdownMenuSeparator />
 *       <DropdownMenuItem onClick={remove} className="text-text-destructive">Delete</DropdownMenuItem>
 *     </DropdownMenuContent>
 *   </DropdownMenu>
 *
 * Items' onClick / onSelect get a stand-in event (preventDefault and
 * stopPropagation do nothing): choosing an item closes the menu.
 *
 * A React Aria menu (role menu / menuitem, arrow keys, Escape, focus back to
 * the trigger) in BoardUI's compact dropdown look (board/base/dropdown/
 * menu-styles). The trigger takes its child's label and icon (a board Button
 * with leadingIcon, or any element's children) and BoardUI's ghost icon look.
 */
import { isValidElement, useState } from 'react';
import { Button as AriaButton, Header, Menu, MenuItem, MenuSection, MenuTrigger, Popover, Separator } from 'react-aria-components';
import {
  MENU_DIVIDER_COMPACT, MENU_ITEM, MENU_ITEM_COMPACT, MENU_POPOVER_COMPACT, MENU_POPOVER_SURFACE,
} from '@/components/board/base/dropdown/menu-styles';
import { cx } from '@/lib/board/cx';

/** Plain text of a node, for the menu's type-to-select. */
function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf(node.props.children);
  return '';
}

export function DropdownMenu({ open, onOpenChange, children }) {
  const [inner, setInner] = useState(false);
  const isOpen = open ?? inner;
  return (
    <MenuTrigger
      isOpen={isOpen}
      onOpenChange={(o) => {
        setInner(o);
        onOpenChange?.(o);
      }}
    >
      {children}
    </MenuTrigger>
  );
}

const TRIGGER_SIZE = { medium: 'size-9', small: 'size-8', xs: 'size-6' };
const ICON_SIZE = { medium: 'size-5', small: 'size-[18px]', xs: 'size-3.5' };

export function DropdownMenuTrigger({ asChild, children, className, ...rest }) {
  const child = asChild && isValidElement(children) ? children : null;
  const props = child ? child.props : { children, className, ...rest };
  const size = props.size || 'small';
  const Icon = props.leadingIcon;
  const iconOnly = props.iconOnly || (Icon && props.children == null);
  return (
      <AriaButton
        aria-label={props['aria-label']}
        title={props.title}
        isDisabled={props.disabled}
        className={cx(
          'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-2lg text-foreground-icon-secondary outline-none',
          'transition-colors duration-150 ease hover:bg-background-secondary-hover hover:text-foreground-icon-primary',
          'focus-visible:ring-2 focus-visible:ring-border-focus-ring data-[pressed]:bg-background-secondary-hover',
          'disabled:cursor-not-allowed disabled:opacity-50',
          iconOnly ? TRIGGER_SIZE[size] || TRIGGER_SIZE.small : 'h-8 px-2 text-body-medium text-text-primary',
          child ? props.className : className,
        )}
      >
        {Icon ? <Icon className={cx(ICON_SIZE[size] || ICON_SIZE.small, 'shrink-0')} aria-hidden /> : null}
        {!iconOnly ? props.children : null}
      </AriaButton>
  );
}

export function DropdownMenuContent({ align = 'start', className, children, 'aria-label': ariaLabel = 'Actions' }) {
  return (
    <Popover
      placement={align === 'end' ? 'bottom end' : 'bottom start'}
      offset={4}
      className={cx(MENU_POPOVER_SURFACE, MENU_POPOVER_COMPACT, 'min-w-48', className)}
    >
      <Menu aria-label={ariaLabel} className="flex w-full flex-col gap-1 outline-none">
        {children}
      </Menu>
    </Popover>
  );
}

export function DropdownMenuItem({ onClick, onSelect, disabled, className, children }) {
  return (
    <MenuItem
      textValue={textOf(children).trim() || undefined}
      isDisabled={disabled}
      onAction={() => {
        // Callers written for the old menu call e.preventDefault() / e.stopPropagation().
        const event = { preventDefault() {}, stopPropagation() {} };
        onSelect?.(event);
        onClick?.(event);
      }}
      className={({ isFocused, isDisabled }) => cx(
        MENU_ITEM,
        MENU_ITEM_COMPACT,
        'text-body-regular',
        isFocused && 'bg-dropdown-item-hover-background',
        isDisabled && 'cursor-not-allowed opacity-50',
        // The pages' cursor-pointer is the menu's own; their colour stays.
        String(className || '').replace(/\bcursor-pointer\b/g, ''),
      )}
    >
      {children}
    </MenuItem>
  );
}

export function DropdownMenuSeparator({ className }) {
  return <Separator className={cx('h-px shrink-0 bg-border-button-default', MENU_DIVIDER_COMPACT, className)} />;
}

/** A labelled group of items: <DropdownMenuGroup><DropdownMenuLabel>Copy ID</DropdownMenuLabel>…</DropdownMenuGroup>. */
export function DropdownMenuGroup({ children, className }) {
  return <MenuSection className={cx('flex flex-col gap-1', className)}>{children}</MenuSection>;
}

/** A group's label (inside DropdownMenuGroup). */
export function DropdownMenuLabel({ children, className }) {
  return <Header className={cx('px-2 pt-1 text-caption-2-medium uppercase text-text-tertiary', className)}>{children}</Header>;
}
