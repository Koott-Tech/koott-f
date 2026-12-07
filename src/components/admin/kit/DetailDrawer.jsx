'use client';

import { isValidElement, useRef, useState } from 'react';
import { RiErrorWarningLine, RiMore2Fill } from '@remixicon/react';
import { Drawer, DrawerBody, DrawerHeader } from '@/components/board/base/drawer/drawer';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { Skeleton, SkeletonText } from '@/components/board/base/skeleton/skeleton';
import { SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import {
  Dropdown,
  DropdownGroup,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from '@/components/board/base/dropdown/dropdown';
import { cx } from '@/lib/board/cx';
import useKeepDrawerFocus from './useKeepDrawerFocus';

// Full screen below 640px: no inset, no rounded corners.
export const DRAWER_OVERLAY_PHONE = 'max-sm:p-0';
export const DRAWER_PANEL_PHONE = 'max-sm:rounded-none max-sm:border-0';

function Pending({ className }) {
  return <SpinnerGlyph size="sm" className={cx(className, 'text-current')} />;
}

/** One header button from { label, onPress, icon, variant, isPending, isDisabled }. */
function ActionButton({ action, variant }) {
  const pending = Boolean(action.isPending);
  return (
    <Button
      variant={action.variant ?? variant}
      size="small"
      leadingIcon={pending ? Pending : action.icon}
      disabled={action.isDisabled}
      aria-busy={pending || undefined}
      onClick={() => {
        if (!pending) action.onPress?.();
      }}
    >
      {action.label}
    </Button>
  );
}

function MoreMenu({ actions, label }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dropdown isOpen={isOpen} onOpenChange={setIsOpen}>
      <DropdownTrigger
        aria-label={label}
        className={cx(
          'inline-flex size-8 shrink-0 items-center justify-center rounded-2lg border border-border-button-default',
          'bg-background-primary-default text-foreground-icon-secondary shadow-xs',
          'transition-[background-color] duration-150 ease hover:bg-background-primary-hover',
          isOpen && 'bg-background-primary-hover',
        )}
      >
        <RiMore2Fill className="size-4 shrink-0" aria-hidden />
      </DropdownTrigger>
      <DropdownPopover aria-label={label} placement="bottom end" className="w-[220px] p-2">
        <DropdownGroup>
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <DropdownItem
                key={action.id ?? action.label}
                className={cx('px-2 py-1.5', action.isDisabled && 'pointer-events-none opacity-50')}
                onSelect={() => {
                  if (action.isDisabled) return;
                  setIsOpen(false);
                  action.onPress?.();
                }}
              >
                {Icon ? (
                  <Icon
                    className={cx('size-[18px] shrink-0', action.isDanger ? 'text-foreground-icon-error' : 'text-foreground-icon-secondary')}
                    aria-hidden
                  />
                ) : null}
                <span className={cx('truncate text-body-medium', action.isDanger ? 'text-text-destructive' : 'text-text-primary')}>
                  {action.label}
                </span>
              </DropdownItem>
            );
          })}
        </DropdownGroup>
      </DropdownPopover>
    </Dropdown>
  );
}

function Chips({ chips }) {
  if (!chips) return null;
  if (!Array.isArray(chips)) return <div className="mt-2 flex flex-wrap items-center gap-1.5">{chips}</div>;
  const list = chips.filter(Boolean);
  if (!list.length) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {list.map((chip, i) =>
        isValidElement(chip) || typeof chip !== 'object' ? (
          <span key={i}>{chip}</span>
        ) : (
          <Chip key={chip.id ?? chip.label ?? i} variant="caption" color={chip.color ?? 'soft'}>
            {chip.label}
          </Chip>
        ),
      )}
    </div>
  );
}

function Section({ title, children, id }) {
  const headingId = id ? `detail-section-${id}` : undefined;
  return (
    <section aria-labelledby={title ? headingId : undefined} className="flex flex-col gap-3">
      {title ? (
        <h3 id={headingId} className="text-caption-1-medium text-text-secondary uppercase">
          {title}
        </h3>
      ) : null}
      <div className="text-body-regular text-text-primary">{children}</div>
    </section>
  );
}

function LoadingBody() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton shape="text" className="h-3 w-24" />
          <SkeletonText lines={3} />
        </div>
      ))}
    </div>
  );
}

function ErrorBody({ error, onRetry }) {
  const message = typeof error === 'string' ? error : error?.message;
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-6">
      <p className="flex items-center gap-2 text-body-medium text-text-primary">
        <RiErrorWarningLine className="size-5 shrink-0 text-foreground-icon-error" aria-hidden />
        Couldn’t load this.
      </p>
      {message ? <p className="text-body-regular text-text-secondary">{message}</p> : null}
      {onRetry ? (
        <Button variant="secondary" size="small" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

/**
 * DetailDrawer: a record's details in a right-hand drawer (admin redesign S2.4).
 *
 *   const drawer = useDrawerParam('booking');
 *   <DetailDrawer
 *     isOpen={drawer.isOpen}
 *     onClose={drawer.close}
 *     title="Asha Menon"
 *     subtitle="Individual · 3 Dec 10:00"
 *     chips={[{ label: 'Upcoming', color: 'blue' }]}
 *     primaryAction={{ label: 'Mark complete', onPress, icon, isPending }}
 *     secondaryActions={[{ label: 'Reschedule', onPress }]}
 *     menuActions={[{ id: 'cancel', label: 'Cancel session', onPress, icon, isDanger: true }]}
 *     sections={[
 *       { id: 'details', title: 'Details', content: <dl>…</dl> },
 *       { id: 'history', title: 'History', content: <HistorySection recordId={drawer.id} /> },
 *     ]}
 *     isLoading={!booking}
 *     error={loadError}
 *     onRetry={reload}
 *   />
 *
 * - isOpen / onClose (or onOpenChange(open)): controlled. Escape, the
 *   backdrop and the close button all call onClose.
 * - title (names the dialog), subtitle (described-by). Without a title (or
 *   with a node title) the dialog is named by aria-label, else "Loading…" /
 *   "Details"; the header shows "Loading…" while isLoading.
 * - chips: [{ label, color }] (BoardUI Chip colours) or nodes.
 * - primaryAction / secondaryActions: header buttons; menuActions: the ⋮ menu.
 *   Action = { id?, label, onPress, icon?, isPending?, isDisabled?, isDanger? }.
 * - sections [{ id, title, content }] and/or children, in the scrolling body.
 * - isLoading shows a skeleton; error (string | Error) shows it with Retry
 *   (onRetry). Actions hide while either shows.
 * - size: 'md' (400px) or 'lg' (600px, default). Full screen below 640px.
 * Focus moves into the drawer on open and back to what had it (the table
 * row) on close; when nothing had it (opened from the URL or ⌘K) or that is
 * gone, to the shell's <main>. If focus would fall to <body> while it is open (a confirm
 * opened from ⋮ closed and the ⋮ menu is gone), it goes back to the drawer.
 */
export default function DetailDrawer({
  isOpen,
  onClose,
  onOpenChange,
  title,
  subtitle,
  chips,
  primaryAction,
  secondaryActions = [],
  menuActions = [],
  menuLabel = 'More actions',
  sections,
  children,
  isLoading = false,
  error = null,
  onRetry,
  size = 'lg',
  className,
  'aria-label': ariaLabel,
}) {
  const handleOpenChange = (open) => {
    onOpenChange?.(open);
    if (!open) onClose?.();
  };
  const showActions = !isLoading && !error;
  const secondary = secondaryActions.filter(Boolean);
  const menu = menuActions.filter(Boolean);
  const hasActions = showActions && (primaryAction || secondary.length || menu.length);
  // Always name the dialog with aria-label (the title when it is text). React
  // Aria finds the heading only on the first render after aria-label goes
  // away, so toggling it (no title while loading, then a title) left the
  // dialog unnamed and warned.
  const dialogLabel =
    typeof title === 'string' && title.trim() ? title : ariaLabel || (isLoading ? 'Loading…' : 'Details');
  const focusAnchorRef = useRef(null);
  useKeepDrawerFocus(Boolean(isOpen), focusAnchorRef);

  return (
    <Drawer
      isOpen={Boolean(isOpen)}
      onOpenChange={handleOpenChange}
      placement="end"
      size={size}
      aria-label={dialogLabel}
      overlayClassName={DRAWER_OVERLAY_PHONE}
      className={cx(DRAWER_PANEL_PHONE, className)}
    >
      <span ref={focusAnchorRef} hidden />
      <DrawerHeader title={title || (isLoading ? 'Loading…' : ariaLabel || 'Details')} description={subtitle || undefined}>
        {!isLoading ? <Chips chips={chips} /> : null}
        {hasActions ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {primaryAction ? <ActionButton action={primaryAction} variant="primary" /> : null}
            {secondary.map((action) => (
              <ActionButton key={action.id ?? action.label} action={action} variant="secondary" />
            ))}
            {menu.length ? <MoreMenu actions={menu} label={menuLabel} /> : null}
          </div>
        ) : null}
      </DrawerHeader>
      <DrawerBody className="pt-3">
        {isLoading ? (
          <LoadingBody />
        ) : error ? (
          <ErrorBody error={error} onRetry={onRetry} />
        ) : (
          <div className="flex flex-col gap-6">
            {(sections ?? []).filter(Boolean).map((section) => (
              <Section key={section.id ?? section.title} id={section.id} title={section.title}>
                {section.content}
              </Section>
            ))}
            {children}
          </div>
        )}
      </DrawerBody>
    </Drawer>
  );
}

export { Section as DetailSection };
