'use client';

import AdminRescheduleModal from '@/components/AdminRescheduleModal';
import AdminTransferSessionModal from '@/components/AdminTransferSessionModal';
import AdminManualBookingModal from '@/components/AdminManualBookingModal';
import AdminBookNextPackageSessionModal from '@/components/AdminBookNextPackageSessionModal';
import AdminEditSessionModal from '@/components/AdminEditSessionModal';
import SessionCompletionModal from '@/components/SessionCompletionModal';

/**
 * The old page's modals, unchanged, opened by useBookingActions' `modal`
 * state (S3.1 part A; a later part turns each into a FormDrawer).
 *
 * Render it OUTSIDE the page's BoardRoot: these modals use the site's type,
 * which the shell's .board-legacy wrapper keeps and a BoardRoot resets. The
 * page closes its booking drawer before one opens (beforeModal), since the
 * drawer traps focus.
 */
export default function LegacyBookingModals({ actions }) {
  const { modal, closeModal } = actions;
  const kind = modal?.kind;
  const booking = modal?.booking ?? null;

  return (
    <>
      <AdminRescheduleModal
        isOpen={kind === 'reschedule'}
        onClose={closeModal}
        session={kind === 'reschedule' ? booking : null}
        onRescheduleSuccess={(updated) => actions.rescheduled(booking, updated)}
      />

      <AdminManualBookingModal
        isOpen={kind === 'newBooking'}
        onClose={closeModal}
        onBookingSuccess={() => actions.created('newBooking')}
      />

      {/* Add a record only: no Meet link, no notifications. */}
      <AdminManualBookingModal
        recordOnly
        isOpen={kind === 'addRecord'}
        onClose={closeModal}
        onBookingSuccess={() => actions.created('addRecord')}
      />

      <AdminBookNextPackageSessionModal
        isOpen={kind === 'bookNext'}
        onClose={closeModal}
        session={kind === 'bookNext' ? booking : null}
        onSuccess={() => actions.bookedNext(booking)}
      />

      <AdminEditSessionModal
        isOpen={kind === 'edit'}
        onClose={closeModal}
        session={kind === 'edit' ? booking : null}
        onUpdateSuccess={(updated) => actions.editSaved(booking, updated)}
      />

      <AdminTransferSessionModal
        isOpen={kind === 'transfer'}
        onClose={closeModal}
        session={kind === 'transfer' ? booking : null}
        onTransferSuccess={() => actions.transferred(booking)}
      />

      <SessionCompletionModal
        isOpen={kind === 'complete'}
        onClose={closeModal}
        session={kind === 'complete' ? booking : null}
        onSubmit={(form) => actions.completeSession(booking, form)}
        fieldsOptional
        wide
      />
    </>
  );
}
