'use client';

import { useState } from 'react';
import BookNextForm from './forms/BookNextForm';
import CompleteSessionForm from './forms/CompleteSessionForm';
import EditBookingForm from './forms/EditBookingForm';
import ManualBookingForm from './forms/ManualBookingForm';
import RescheduleForm from './forms/RescheduleForm';
import TransferForm from './forms/TransferForm';

/**
 * The Bookings page's form drawers (admin redesign S3.1 part B), driven by
 * useBookingActions' `modal` state ({ kind, booking }). They replace the old
 * modals (AdminManualBookingModal, AdminRescheduleModal,
 * AdminTransferSessionModal, AdminEditSessionModal,
 * AdminBookNextPackageSessionModal, SessionCompletionModal).
 *
 * Render it inside the page's BoardRoot. A form opened from the booking
 * drawer opens over it: FormDrawer keeps focus in the top drawer, so the
 * booking drawer stays open underneath.
 */
export default function BookingForms({ actions }) {
  const { modal, closeModal } = actions;
  const kind = modal?.kind;
  const booking = modal?.booking ?? null;
  // Each form keeps its last booking while it slides out.
  const [last, setLast] = useState({});
  if (kind && last[kind] !== booking) setLast((prev) => ({ ...prev, [kind]: booking }));
  const props = (k) => ({
    isOpen: kind === k,
    booking: kind === k ? booking : (last[k] ?? null),
    onClose: closeModal,
    actions,
  });

  return (
    <>
      <ManualBookingForm {...props('newBooking')} />
      <ManualBookingForm {...props('addRecord')} recordOnly />
      <RescheduleForm {...props('reschedule')} />
      <TransferForm {...props('transfer')} />
      <EditBookingForm {...props('edit')} />
      <BookNextForm {...props('bookNext')} />
      <BookNextForm {...props('bookNextOfPackage')} ofPackage />
      <CompleteSessionForm {...props('complete')} />
    </>
  );
}
