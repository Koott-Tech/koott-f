'use client';

import BoardRoot from '@/components/admin/BoardRoot';
import { Spinner } from '@/components/board/base/spinner/spinner';
import { cx } from '@/lib/board/cx';

/**
 * Shared look for role pages restyled to the BoardUI kit (admin redesign
 * Phase 5): Finance (/finance/*) and the psychologist dashboard
 * (/psychologist/*), in the staff shell since story 16.1. The portal's layout
 * loads BoardUI's sheet (@/styles/board/admin.css, once per portal: CM-21);
 * each page wraps itself in KitPage, which is its own BoardRoot.
 *
 * Native <input> / <select> keep their handlers; FIELD gives them BoardUI's
 * input look (the grey fill and focus ring of board/base/input).
 */

/** A white card with BoardUI's border. Add padding where it is used. */
export const CARD = 'min-w-0 rounded-xl border border-separator-border bg-background-full';

/** A native input or select, in BoardUI's input style. */
export const FIELD =
  'h-9 min-w-0 rounded-2lg border-0 bg-background-tertiary-default px-2.5 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent transition-shadow placeholder:text-text-tertiary hover:bg-background-tertiary-hover focus:ring-border-focus-ring disabled:cursor-not-allowed disabled:text-input-disabled-text';

/** A smaller FIELD, for selects inside table rows. */
export const FIELD_SM =
  'h-8 min-w-0 rounded-lg border-0 bg-background-tertiary-default px-2 text-caption-1-regular text-text-primary outline-none ring-2 ring-inset ring-transparent focus:ring-border-focus-ring disabled:cursor-not-allowed disabled:text-input-disabled-text';

/** A textarea in BoardUI's input style. */
export const TEXTAREA =
  'min-w-0 rounded-2lg border-0 bg-background-tertiary-default px-2.5 py-2 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent placeholder:text-text-tertiary focus:ring-border-focus-ring';

/** A field label. */
export const LABEL = 'text-caption-1-medium text-text-secondary';

/** A table in BoardUI's table style; put it in TableScroll so it scrolls on phones. */
export const TABLE = 'bui-table bui-table-sm';

/** Wraps a wide table so it scrolls sideways inside its card, not the page. */
export function TableScroll({ className = '', children }) {
  return <div className={cx('min-w-0 overflow-x-auto', className)}>{children}</div>;
}

/**
 * The page: its own BoardRoot, a title row with actions, then the content.
 * `leading` sits before the title (a Back button on an editor).
 */
export function KitPage({ title, description, actions, leading, className = '', children, maxWidth = 'max-w-[1400px]' }) {
  const heading = title ? (
    <div className="flex min-w-0 flex-col gap-1">
      <h1 className="text-title-1-semibold text-text-primary">{title}</h1>
      {description ? <p className="text-body-regular text-text-secondary">{description}</p> : null}
    </div>
  ) : null;
  return (
    <BoardRoot>
      <div className={cx('mx-auto flex w-full min-w-0 flex-col gap-4 p-4 sm:p-6 print:p-0', maxWidth, className)}>
        {title ? (
          <header className="flex flex-wrap items-end justify-between gap-3 print:hidden">
            {leading ? (
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0">{leading}</div>
                {heading}
              </div>
            ) : (
              heading
            )}
            {actions ? <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div> : null}
          </header>
        ) : null}
        {children}
      </div>
    </BoardRoot>
  );
}

/** A centred spinner while a page's first load is in. */
export function PageSpinner({ label = 'Loading', className = 'py-20' }) {
  return (
    <div className={cx('flex justify-center text-accent-700', className)}>
      <Spinner size="lg" aria-label={label} />
    </div>
  );
}

/** A card with a title, an optional description and actions. */
export function Section({ title, description, actions, className = '', bodyClassName = '', children, id }) {
  return (
    <section aria-labelledby={id} className={cx(CARD, 'flex flex-col gap-3 p-4', className)}>
      {title || actions ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            {title ? (
              <h2 id={id} className="text-body-semibold text-text-primary">
                {title}
              </h2>
            ) : null}
            {description ? <p className="text-caption-1-regular text-text-secondary">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={cx('min-w-0', bodyClassName)}>{children}</div>
    </section>
  );
}

/** Tones for small status pills (paid, pending, failed…). */
export const PILL = {
  green: 'bg-status-completed-bg text-status-completed-text',
  red: 'bg-status-no-show-bg text-status-no-show-text',
  amber: 'bg-status-needs-marking-bg text-status-needs-marking-text',
  blue: 'bg-status-upcoming-bg text-status-upcoming-text',
  gray: 'bg-status-cancelled-bg text-status-cancelled-text',
};

export function Pill({ tone = 'gray', className = '', children }) {
  return (
    <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-caption-1-medium whitespace-nowrap', PILL[tone] || PILL.gray, className)}>
      {children}
    </span>
  );
}
