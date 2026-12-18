'use client';

import { EVENT_BASE } from '@/lib/wixPaths';
import { useEffect, useRef, useState } from 'react';
import { RiArrowLeftLine, RiCloseLine, RiExternalLinkLine, RiLayoutLeftLine } from '@remixicon/react';
import BoardRoot from '@/components/admin/BoardRoot';
import { LinkButton } from '@/components/admin/cms/builder/PageBuilder';
import { Pill } from '@/components/admin/kit/pageUi';
import { Button, ButtonLink } from '@/components/board/base/buttons/button';
import { cx } from '@/lib/board/cx';

/**
 * The event page builder's screen (story 16.3d), in place of the old
 * EventWorkshopCmsEditorLayout, on BoardUI parts in the staff shell:
 *
 *   bar      Show editor (phones, while the editor is hidden), Back to list;
 *            "Saved" after a save, View live, the save button
 *   panel    "Event page builder" and the page's path, Close editor (phones),
 *            the error line, the form; it scrolls on its own
 *   preview  the public page with the draft, beside the panel from md up; on
 *            a phone the panel and the preview take turns, the panel first
 *
 * The bar and the panel each sit in their own BoardRoot; the preview is their
 * sibling, so no .board-root sits between it and the shell's <main>. The
 * shell gives an event editor route a fixed height (isCmsEditorPath), and the
 * screen fills it.
 *
 * Props: slug, savedFlash, backHref, liveHref, saveButton, errorBanner,
 * editor, preview, scrollRef (the panel's scroller, for the error line).
 */
export default function EventBuilderLayout({ slug, savedFlash, backHref, liveHref, saveButton, errorBanner, editor, preview, scrollRef }) {
  const [showSidebar, setShowSidebar] = useState(true);
  const showRef = useRef(null);
  const closeRef = useRef(null);
  const toggled = useRef(false);

  // On a phone, focus follows the switch: Close editor → Show editor, and back.
  useEffect(() => {
    if (!toggled.current) return;
    (showSidebar ? closeRef : showRef).current?.focus({ preventScroll: true });
  }, [showSidebar]);
  const toggle = (next) => {
    toggled.current = true;
    setShowSidebar(next);
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <BoardRoot toaster={false} className="shrink-0">
        <div data-builder-bar="" className="flex flex-wrap items-center justify-between gap-2 border-b border-separator-border bg-background-full px-3 py-2 sm:px-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {!showSidebar ? (
              <Button ref={showRef} type="button" variant="secondary" size="small" leadingIcon={RiLayoutLeftLine} className="md:hidden" onClick={() => toggle(true)}>
                Show editor
              </Button>
            ) : null}
            <LinkButton href={backHref} variant="secondary" size="small" leadingIcon={RiArrowLeftLine}>
              Back to list
            </LinkButton>
          </div>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
            {savedFlash ? <Pill tone="green">Saved</Pill> : null}
            <ButtonLink href={liveHref} target="_blank" rel="noopener noreferrer" variant="secondary" size="small" leadingIcon={RiExternalLinkLine}>
              View live
            </ButtonLink>
            {saveButton}
          </div>
        </div>
      </BoardRoot>

      <div className="flex min-h-0 flex-1">
        <BoardRoot toaster={false} className={cx('relative z-10 flex min-h-0 w-full md:w-96 md:shrink-0', !showSidebar && 'max-md:hidden')}>
          <aside aria-label="Event page builder" className="flex min-h-0 w-full flex-col border-separator-border bg-background-secondary-default md:border-r">
            <div className="flex shrink-0 items-start justify-between gap-2 border-b border-separator-border bg-background-full px-3 py-2.5 md:px-4">
              <div className="flex min-w-0 flex-col gap-0.5">
                <h2 className="text-body-semibold text-text-primary">Event page builder</h2>
                <p className="break-all text-caption-1-regular text-text-tertiary" title={slug ? `${EVENT_BASE}/${slug}` : undefined}>
                  {EVENT_BASE}/{slug || '…'}
                </p>
              </div>
              <Button
                ref={closeRef}
                type="button"
                variant="secondary"
                size="small"
                iconOnly
                leadingIcon={RiCloseLine}
                aria-label="Close editor"
                title="Close editor"
                className="md:hidden"
                onClick={() => toggle(false)}
              />
            </div>
            <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain p-3 md:p-4" data-event-cms-editor-scroll="true">
              {errorBanner}
              {editor}
            </div>
          </aside>
        </BoardRoot>

        {/* The public page with the draft. On a phone it waits behind the panel. */}
        <div className={cx('min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain bg-background-full', showSidebar && 'max-md:hidden')}>
          {preview}
        </div>
      </div>
    </div>
  );
}
