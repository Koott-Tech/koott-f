'use client';

import { RiWhatsappLine } from '@remixicon/react';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { TypedConfirmModal } from '@/components/admin/kit';
import { clientName, formatDate, formatPrice, formatTime, therapistName } from './bookingFormat';

/**
 * The typed confirmations for Cancel + refund and Delete (D10), driven by
 * useBookingActions' `confirm` state. Render it inside the page's BoardRoot.
 * The person types the client's name (or REFUND / DELETE when there is none).
 * And koott-b's question before a WhatsApp message goes out once more (`again`).
 */
export default function BookingDialogs({ actions }) {
  const { confirm, confirmOpen, setConfirmOpen } = actions;
  const booking = confirm?.booking;
  const name = clientName(booking);
  const when = booking ? `${formatDate(booking.scheduled_date)} at ${formatTime(booking.scheduled_time)}` : '';
  const isRefund = confirm?.kind === 'refund';
  const expected = name || (isRefund ? 'REFUND' : 'DELETE');

  return (
    <>
    <TypedConfirmModal
      isOpen={confirmOpen}
      onOpenChange={setConfirmOpen}
      title={isRefund ? 'Cancel and refund?' : 'Delete this booking?'}
      description={
        !booking
          ? undefined
          : isRefund
            ? `${name || 'This'} session on ${when} is cancelled and the therapist’s Google Calendar event is removed, so the slot reopens. A refund request${booking.price != null ? ` for ${formatPrice(booking.price)}` : ''} goes to Operations. Once they approve, Razorpay refunds an online payment; any other payment is paid back by hand. This can’t be undone.`
            : `${name ? `${name}’s` : 'This'} session on ${when} is deleted. This can’t be undone.`
      }
      expectedText={expected}
      inputLabel={`Type “${expected}” to confirm`}
      confirmLabel={isRefund ? 'Cancel + refund' : 'Delete'}
      pendingLabel={isRefund ? 'Cancelling…' : 'Deleting…'}
      onConfirm={() => (isRefund ? actions.cancelRefund(booking) : actions.deleteBooking(booking))}
    />
    <WhatsappAgainDialog actions={actions} />
    </>
  );
}

function WhatsappAgainDialog({ actions }) {
  const { again, againOpen, setAgainOpen, sendWhatsappAgain } = actions;
  const b = again?.booking;
  const name = b && (again.to === 'client' ? clientName(b) : therapistName(b));
  return (
    <AlertDialog
      isOpen={Boolean(againOpen)}
      onOpenChange={setAgainOpen}
      variant="default"
      icon={RiWhatsappLine}
      title={`WhatsApp to the ${again?.to ?? 'client'} again?`}
      description={again?.question}
      confirmLabel="Send again"
      pendingLabel="Sending…"
      onConfirm={sendWhatsappAgain}
    >
      {b ? (
        <p className="text-body-regular text-text-secondary">
          {[name, `${formatDate(b.scheduled_date)} at ${formatTime(b.scheduled_time)}`].filter(Boolean).join(' · ')}
        </p>
      ) : null}
    </AlertDialog>
  );
}
