'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiArrowLeftLine, RiLayoutLeftLine, RiSave3Line, RiSideBarLine } from '@remixicon/react';
import BoardRoot from '@/components/admin/BoardRoot';
import { Button, ButtonLink } from '@/components/board/base/buttons/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import { cx } from '@/lib/board/cx';

/**
 * The Better Parenting and Assessment page builders' screen (story 16.3c), on
 * BoardUI parts in the staff shell:
 *
 *   bar      Back to the list, Hide / Show Editor, the page's path, the
 *            builder's own actions (View Live)
 *   panel    the builder's title and Preview / Edit; Basic Settings and Page
 *            Elements, or the open section's editor and Close Editor; Cancel
 *            and Save Changes
 *   preview  the public page with the draft (renderPreview), beside the panel
 *            from md up; on a phone the panel and the preview take turns
 *
 * The bar and the panel each sit in their own BoardRoot; the preview is their
 * sibling, so no .board-root sits between it and the shell's <main>.
 *
 * The words, the sections and the flow are the old builders'. Opening a
 * section moves focus to its heading; closing it gives focus back to the
 * Page Elements button that opened it.
 */

const SpinnerIcon = ({ className }) => <SpinnerGlyph size="sm" className={cx(className, 'text-current')} />;

/**
 * A link in a BoardUI button's look that moves inside the app (Next's client
 * navigation). Also the event page editor's (16.3d).
 */
export function LinkButton({ href, children, ...props }) {
  const router = useRouter();
  return (
    <ButtonLink
      href={href}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        router.push(href);
      }}
      {...props}
    >
      {children}
    </ButtonLink>
  );
}

/*
 * The shell gives a page the height under its top bar (4rem) and, below lg,
 * above its tab bar (4rem, which <main>'s bottom padding keeps clear). The
 * builder takes exactly that and scrolls inside its panel and its preview.
 */
const FRAME = 'flex h-[calc(100dvh-8rem-env(safe-area-inset-bottom))] min-h-0 flex-col overflow-hidden lg:h-[calc(100dvh-4rem)]';
const HEADING = 'text-caption-1-medium text-text-secondary';

/**
 * Props:
 *   panelTitle        the panel's heading ("Page Builder")
 *   backHref / backLabel   the list, and the Back button's name
 *   barTitle          the page's path in the bar (optional)
 *   barActions        the bar's right side (optional)
 *   basic             the Basic Settings fields
 *   elements          [{ id, label, icon }], the Page Elements list
 *   renderEditor(id)  a section's editor
 *   renderPreview({ isPreviewMode, onEdit })
 *   onCancel, onSave, loading
 */
export default function PageBuilder({
  panelTitle,
  backHref,
  backLabel,
  barTitle = null,
  barActions = null,
  basic,
  elements,
  renderEditor,
  renderPreview,
  onCancel,
  onSave,
  loading = false,
}) {
  const [activeElement, setActiveElement] = useState(null);
  const [isPreviewMode, setIsPreviewMode] = useState(true);
  const [showSidebar, setShowSidebar] = useState(true);
  const bodyRef = useRef(null);
  const openedFrom = useRef(null);

  const openElement = (type) => {
    setActiveElement({ type });
    setShowSidebar(true);
  };
  const closeElement = () => {
    openedFrom.current = activeElement?.type || null;
    setActiveElement(null);
  };

  // A section's editor starts at its top, with focus on its heading; closing it
  // returns focus to the button that opened it.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    body.scrollTop = 0;
    if (activeElement) {
      body.querySelector('h3')?.focus({ preventScroll: true });
    } else if (openedFrom.current) {
      body.querySelector(`[data-element="${openedFrom.current}"]`)?.focus({ preventScroll: true });
      openedFrom.current = null;
    }
  }, [activeElement]);

  return (
    <div className={FRAME}>
      <BoardRoot toaster={false} className="shrink-0">
        <div data-builder-bar="" className="flex flex-wrap items-center justify-between gap-2 border-b border-separator-border bg-background-full px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <LinkButton href={backHref} variant="secondary" size="small" iconOnly leadingIcon={RiArrowLeftLine} aria-label={backLabel} title={backLabel} />
            <Button
              type="button"
              variant="secondary"
              size="small"
              leadingIcon={showSidebar ? RiLayoutLeftLine : RiSideBarLine}
              aria-expanded={showSidebar}
              onClick={() => setShowSidebar((s) => !s)}
            >
              {showSidebar ? 'Hide Editor' : 'Show Editor'}
            </Button>
            {barTitle ? <p className="min-w-0 truncate text-body-regular text-text-tertiary">{barTitle}</p> : null}
          </div>
          {barActions ? <div className="flex items-center gap-2">{barActions}</div> : null}
        </div>
      </BoardRoot>

      <div className="flex min-h-0 flex-1">
        {showSidebar ? (
          <BoardRoot toaster={false} className="relative z-10 flex min-h-0 w-full md:w-80 md:shrink-0 lg:w-96">
            <aside aria-label={panelTitle} className="flex min-h-0 w-full flex-col border-separator-border bg-background-full md:border-r">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-separator-border px-3 py-2.5 md:px-4">
                <h2 className="text-body-semibold text-text-primary">{panelTitle}</h2>
                <SegmentedControl
                  aria-label="Builder mode"
                  selectedKeys={[isPreviewMode ? 'preview' : 'edit']}
                  onSelectionChange={(keys) => setIsPreviewMode([...keys][0] === 'preview')}
                >
                  <SegmentedControlItem id="preview">Preview</SegmentedControlItem>
                  <SegmentedControlItem id="edit">Edit</SegmentedControlItem>
                </SegmentedControl>
              </div>

              <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto p-3 md:p-4">
                {activeElement ? (
                  <div className="flex flex-col gap-4 [&_h3]:outline-none">
                    {renderEditor(activeElement.type)}
                    <div className="border-t border-separator-border pt-4">
                      <Button type="button" variant="secondary" size="small" className="w-full" onClick={closeElement}>
                        Close Editor
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-5">
                    <section className="flex flex-col gap-3">
                      <h3 className={HEADING}>Basic Settings</h3>
                      {basic}
                    </section>
                    <section className="flex flex-col gap-2">
                      <h3 className={HEADING}>Page Elements</h3>
                      {elements.map((el) => (
                        <Button
                          key={el.id}
                          type="button"
                          variant="secondary"
                          size="small"
                          leadingIcon={el.icon}
                          data-element={el.id}
                          className="w-full justify-start"
                          onClick={() => openElement(el.id)}
                        >
                          {el.label}
                        </Button>
                      ))}
                    </section>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 gap-2 border-t border-separator-border p-3 md:p-4">
                <Button type="button" variant="secondary" size="small" className="flex-1" onClick={onCancel}>
                  Cancel
                </Button>
                <Button type="button" size="small" className="flex-1" disabled={loading} leadingIcon={loading ? SpinnerIcon : RiSave3Line} onClick={onSave}>
                  {loading ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </aside>
          </BoardRoot>
        ) : null}

        {/* The public page with the draft. On a phone it waits behind the panel. */}
        <div className={cx('min-h-0 min-w-0 flex-1 overflow-y-auto bg-background-full', showSidebar && 'max-md:hidden')}>
          {renderPreview({ isPreviewMode, onEdit: openElement })}
        </div>
      </div>
    </div>
  );
}
