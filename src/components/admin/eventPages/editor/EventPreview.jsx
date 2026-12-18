'use client';

import { PublicPreview } from '@/components/admin/cms/builder/BuilderPreview';
import { EventDetail } from '@/components/features/events/EventDetail';
import pageBase from '@/components/templates/ServicePage/ServicePage.module.css';
import { previewProps } from './eventPageForm';

/**
 * The event page editor's preview (story 16.3d req 3): 6.3's public event
 * page (EventDetail, registration off) with the draft, inside ServicePage's
 * root and the dec12 skin, exactly as the old edit page drew it. It sits in
 * PublicPreview, a sibling of the editor's BoardRoots, so no .board-root sits
 * between the public page and the shell's <main>.
 *
 * `revision` changes with every edit and draws the page afresh, as before.
 */
export default function EventPreview({ row, cms, revision }) {
  return (
    <PublicPreview>
      <div key={revision} className={pageBase.root} data-k-skin="dec12">
        <EventDetail {...previewProps(row, cms)} />
      </div>
    </PublicPreview>
  );
}
