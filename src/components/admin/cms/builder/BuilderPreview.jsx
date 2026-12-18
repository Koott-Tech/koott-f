'use client';

/**
 * The page builders' preview (story 16.3c req 3): 7.2's CmsPagePreview, the
 * draft drawn by the real ServicePage template through the public page's
 * mapping, exactly as 7.2 left it. It sits in PublicPreview, outside any
 * BoardRoot of its own, so no .board-root (its type reset) sits between the
 * public page and the shell's <main>.
 *
 * In Preview mode each section the builder edits keeps the old wrapper: a
 * ring on hover, "Click to edit", and a click opens that section's editor.
 * The wrapper adds no type or colour to the section itself.
 */
import { CmsPagePreview } from '@/components/features/cms-builder/CmsPagePreview';
import { cx } from '@/lib/board/cx';

/** The public page, as it is: no staff classes, no .board-root. */
export function PublicPreview({ children }) {
  return <div data-public-preview="">{children}</div>;
}

/** A section of the preview that opens its editor when clicked (Preview mode only). */
export function EditableSection({ active, onOpen, children }) {
  return (
    <div
      className={cx('group relative', active && 'cursor-pointer hover:ring-2 hover:ring-inset hover:ring-border-focus-ring')}
      onClick={active ? onOpen : undefined}
    >
      {children}
      {active ? (
        <div className="pointer-events-none absolute right-2 top-2 opacity-0 transition-opacity group-hover:opacity-100">
          <div className="rounded-md bg-button-primary px-2 py-1 text-caption-1-medium text-text-white">Click to edit</div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Props: draft (the form), section ('assessments' | 'better-parenting'),
 * therapists (the builder's list), isPreviewMode, onEdit(type), and
 * tailSpace (the room Better Parenting's preview kept under the page).
 */
export default function BuilderPreview({ draft, section, therapists, isPreviewMode, onEdit, tailSpace = false }) {
  return (
    <PublicPreview>
      <CmsPagePreview
        draft={draft}
        section={section}
        therapists={therapists}
        renderEditable={(type, node) => (
          <EditableSection active={isPreviewMode} onOpen={() => onEdit(type)}>
            {node}
          </EditableSection>
        )}
      />
      {tailSpace ? <div className="py-8" /> : null}
    </PublicPreview>
  );
}
