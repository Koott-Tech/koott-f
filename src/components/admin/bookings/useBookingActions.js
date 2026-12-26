'use client';

import { useCallback, useInsertionEffect, useRef, useState } from 'react';
import {
  RiArrowLeftRightLine,
  RiCalendarScheduleLine,
  RiChat3Line,
  RiCheckboxCircleLine,
  RiDeleteBinLine,
  RiEditLine,
  RiEyeLine,
  RiMessage2Line,
  RiPauseCircleLine,
  RiRefund2Line,
  RiStackLine,
  RiUserForbidLine,
  RiUserUnfollowLine,
  RiVideoOnLine,
  RiWhatsappLine,
} from '@remixicon/react';
import { toast } from '@/components/board/base/toast/toast';
import { clearHistoryCache, useUndoable } from '@/components/admin/kit';
import { clearBookingCache, loadBooking } from './BookingDrawer';
import { adminApi, sessionsApi } from '@/lib/api/staff';
import { completionFailure, isAlreadyCompleted, isRefusal } from '@/lib/completionFailure';
import { sayPriceBack } from '@/lib/priceBack';
import { detailsKeptNote, isCoupleSession, staffCompletion } from '@/lib/sessionCompletionAnswers';
import { isAdminRole } from '@/lib/staffRoles';
import { allowedActions, clientName, getMeetLink, isPastDue, statusChip } from './bookingFormat';

/** A `{ success: false }` body (apiRequest resolves some failures) → an Error. */
function ensureOk(res, fallback) {
  if (res && res.success === false) throw Object.assign(new Error(res.message || res.error || fallback), { status: res.statusCode ?? 400 });
  return res;
}

const priceOf = (b) => (b?.price == null ? {} : { price: b.price });
const nameOf = (b) => clientName(b) || 'Booking';

/**
 * The revert endpoint's 409 codes, in words. Others keep the server's
 * message (nothing_to_undo, already_undone, not_undoable, too_late,
 * not_previous_value, changed_since).
 */
export const UNDO_CODE_MESSAGES = {
  commission_paid: 'The therapist has already been paid for this session, so its completion can’t be undone.',
  slot_taken: 'Someone else has booked this slot since, so the session can’t go back to it.',
};

/** A revert error with a clearer message for the codes above. */
export function withUndoMessage(error) {
  const text = error?.code && UNDO_CODE_MESSAGES[error.code];
  if (!text) return error;
  const out = new Error(text);
  out.code = error.code;
  out.status = error.status;
  return out;
}
const therapistIdOf = (b) => b?.psychologist_id || b?.psychologist?.id || null;

/**
 * useBookingActions(options): every action on a booking (admin redesign
 * S3.1), shared by the Bookings table's row menu and the booking drawer.
 *
 *   const actions = useBookingActions({
 *     onPatch: (id, patch) => list.setRows(…),  // optimistic local change
 *     onReload: list.reload,                     // after a change the server shapes
 *     onRemoved: (id) => …,                      // after delete
 *     onOpen: (booking) => drawer.open(booking.id),
 *     role: user?.role,                          // from useAuth(); Mark complete is
 *                                                // admin/superadmin only (not Operations)
 *     beforeModal, afterModal,                   // optional, around a form drawer
 *   });
 *   <AdminTable primaryAction={actions.primaryFor} rowActions={actions.menuFor} … />
 *   <BookingDialogs actions={actions} />        // typed confirms (BoardUI)
 *   <BookingForms actions={actions} />          // the form drawers (BoardUI)
 *
 * Direct actions, with an Undo toast (useUndoable → adminApi.revertSession):
 * - markNoShow(booking, 'client' | 'therapist')
 * - completeSession(booking, form) (the Mark complete form's submit).
 * - putOnHold(booking): cancel without refund; the slot is freed.
 * - after editSaved(…) when only the status or only the therapist changed.
 * Confirmed with a typed confirm (no Undo): askCancelRefund / cancelRefund,
 * askDelete / deleteBooking.
 * Asked first with koott-b's own question: askWhatsappAgain / sendWhatsappAgain (drawer only).
 * Opened as form drawers (BookingForms; no Undo, the server can't revert
 * them): markComplete (then completeSession, which has Undo), reschedule,
 * transfer, edit, bookNext, bookNextOfPackage, newBooking, addRecord. openMeet opens the Meet link.
 * Undo errors with a 409 code read as UNDO_CODE_MESSAGES. Every other refusal shows
 * koott-b's own message; refused(booking, error) reads the list again for SESSION_CHANGED.
 *
 * State: modal { kind, booking } | null (closeModal), confirm { kind:
 * 'refund' | 'delete', booking } with confirmOpen / setConfirmOpen, and
 * version, bumped after every settled change (a drawer reloads on it).
 * Builders: menuFor(booking, { inDrawer }) → [{ id, label, icon, isDanger,
 * onAction }], primaryFor(booking) → { id, label, icon, onAction } | null.
 */
export default function useBookingActions(options = {}) {
  const opts = useRef(options);
  useInsertionEffect(() => {
    opts.current = options;
  });
  const call = useCallback((name, ...args) => opts.current[name]?.(...args), []);
  // Only admins and superadmins mark sessions complete; Operations doesn't
  // (user decision; the complete endpoint also refuses them).
  const canComplete = isAdminRole(options.role);

  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [version, setVersion] = useState(0);

  const changed = useCallback((id) => {
    if (id) {
      clearHistoryCache(id);
      // Edit opens on the kept details and saves every text: older ones would blank a newer text.
      clearBookingCache(id);
    }
    setVersion((v) => v + 1);
  }, []);

  /** A change koott-b refused because somebody else changed the session: what is on screen is old, so it is read again. */
  const refused = useCallback(
    (booking, error) => {
      if (error?.code !== 'SESSION_CHANGED') return;
      call('onReload');
      changed(booking?.id);
    },
    [call, changed],
  );

  /* ---------------------------------------------------- modal plumbing */

  const modalRef = useRef(null);
  const openModal = useCallback(
    (kind, booking = null) => {
      call('beforeModal', kind, booking);
      modalRef.current = { kind, booking };
      setModal(modalRef.current);
    },
    [call],
  );
  const closeModal = useCallback(() => {
    const m = modalRef.current;
    if (!m) return;
    modalRef.current = null;
    setModal(null);
    call('afterModal', m.kind, m.booking);
  }, [call]);

  /* ------------------------------------------- undoable status changes */

  const revertStatus = useCallback(
    async (booking) => {
      try {
        await adminApi.revertSession(booking.id, { field: 'status', to: booking.status });
      } catch (error) {
        throw withUndoMessage(error);
      } finally {
        changed(booking.id);
      }
    },
    [changed],
  );

  /** The price a cancelled session got back, in words and in the list; an Undo takes it away again (priceOf). */
  const showPriceBack = useCallback(
    (booking, res) => {
      const price = sayPriceBack(res?.data);
      if (price != null) call('onPatch', booking.id, { price });
    },
    [call],
  );

  const runNoShow = useUndoable(
    async (booking, by) => ensureOk(await adminApi.markNoShow(booking.id, by), 'Couldn’t mark the no-show.'),
    (_res, booking) => revertStatus(booking),
    {
      message: (_res, booking, by) => `${nameOf(booking)}: ${by === 'therapist' ? 'therapist' : 'client'} no-show`,
      apply: (booking, by) => call('onPatch', booking.id, { status: 'no_show', no_show_by: by }),
      rollback: (booking) => call('onPatch', booking.id, { status: booking.status, no_show_by: booking.no_show_by ?? null, ...priceOf(booking) }),
      errorMessage: 'Couldn’t mark the no-show. Nothing was changed.',
    },
  );
  const markNoShow = useCallback(
    async (booking, by = 'client') => {
      const out = await runNoShow(booking, by === 'therapist' ? 'therapist' : 'client');
      if (out.ok) {
        showPriceBack(booking, out.result);
        changed(booking.id);
      }
      else refused(booking, out.error);
      return out;
    },
    [runNoShow, changed, refused, showPriceBack],
  );

  const runHold = useUndoable(
    async (booking) => ensureOk(await adminApi.cancelOnlySession(booking.id), 'Couldn’t put it on hold.'),
    (_res, booking) => revertStatus(booking),
    {
      message: (_res, booking) => `${nameOf(booking)}: on hold. The slot is free; reschedule when the client confirms a time.`,
      apply: (booking) => call('onPatch', booking.id, { status: 'on_hold' }),
      rollback: (booking) => call('onPatch', booking.id, { status: booking.status }),
      errorMessage: 'Couldn’t put it on hold. Nothing was changed.',
    },
  );
  const putOnHold = useCallback(
    async (booking) => {
      const out = await runHold(booking);
      if (out.ok) changed(booking.id);
      else refused(booking, out.error);
      return out;
    },
    [runHold, changed, refused],
  );

  // An edit in the old modal already saved; this only offers Undo for it.
  const offerEditUndo = useUndoable(
    async (_booking, _field, _to, updated) => updated,
    async (_res, booking, field, to) => {
      try {
        await adminApi.revertSession(booking.id, { field, to });
      } finally {
        changed(booking.id);
        call('onReload');
      }
    },
    {
      message: (_res, booking, field, _to, updated) =>
        field === 'status'
          ? `${nameOf(booking)}: ${statusChip(updated).label}`
          : `${nameOf(booking)}: moved to another therapist`,
    },
  );

  /* ------------------------------------------------- modal-led actions */

  const markComplete = useCallback(
    (booking) => {
      if (!canComplete) return;
      if (booking?.status === 'completed') {
        toast.error('This session is already completed.');
        return;
      }
      openModal('complete', booking);
    },
    [openModal, canComplete],
  );

  // Completion already saved by completeSession; this shows it with Undo.
  // The server reverses the commission and the client's notification too
  // (koott-b 0f1936d); it refuses once the therapist is paid (commission_paid)
  // or the slot was taken meanwhile (slot_taken).
  const offerCompleteUndo = useUndoable(
    async (_booking, res) => res,
    (_res, booking) => revertStatus(booking),
    {
      // A detail koott-b kept (story 5.2) is said here, for as long as Undo stays.
      message: (res, booking) => [`${nameOf(booking)}: completed`, detailsKeptNote(res?.data?.details_kept, { couple: isCoupleSession(booking) })].filter(Boolean).join('. '),
      apply: (booking) => call('onPatch', booking.id, { status: 'completed' }),
      rollback: (booking) => call('onPatch', booking.id, { status: booking.status, ...priceOf(booking) }),
    },
  );

  /**
   * The Mark complete form's submit (its values, and `saved`: what the
   * session had stored when it opened): POST /admin/sessions/:id/complete, then an Undo toast
   * (revertSession to the status before). Throws on failure so the form stays
   * open with the error. koott-b's refusal is thrown as it is, with its field
   * errors.
   */
  const completeSession = useCallback(
    async (booking, form = {}) => {
      if (!canComplete) throw Object.assign(new Error('Only admins can mark a session complete.'), { status: 403 });
      let res;
      try {
        res = ensureOk(await adminApi.completeSession(booking.id, {
          // An empty text or answer is left out: '' could blank a stored one (a text is
          // emptied on purpose in Edit).
          ...staffCompletion(form, { couple: isCoupleSession(booking), saved: form.saved ?? undefined }),
          completion_date: form.completion_date || '',
        }), 'Couldn’t complete the session.');
      } catch (error) {
        const already = isAlreadyCompleted(error);
        refused(booking, error);
        if (!isRefusal(error)) clearBookingCache(booking.id); // it may be saved all the same
        if (already) {
          // The list and the drawer behind the form are old; the form stays as it is.
          call('onReload');
          changed(booking.id);
        }
        throw already || !isRefusal(error) ? Object.assign(new Error(completionFailure(error)), { status: error?.status }) : error;
      }
      changed(booking.id);
      closeModal();
      const out = await offerCompleteUndo(booking, res);
      showPriceBack(booking, res);
      return out;
    },
    [call, canComplete, changed, closeModal, offerCompleteUndo, refused, showPriceBack],
  );

  const reschedule = useCallback((booking) => openModal('reschedule', booking), [openModal]);
  const rescheduled = useCallback(
    (booking, updated) => {
      call('onPatch', booking.id, updated && typeof updated === 'object' ? updated : {});
      toast.success(`${nameOf(booking)}: rescheduled`);
      changed(booking.id);
    },
    [call, changed],
  );

  const transfer = useCallback(
    (booking) => openModal('transfer', { ...booking, psychologist_id: therapistIdOf(booking) }),
    [openModal],
  );
  const transferred = useCallback(
    (booking) => {
      closeModal();
      call('onReload');
      changed(booking?.id);
    },
    [call, changed, closeModal],
  );

  const edit = useCallback((booking) => openModal('edit', booking), [openModal]);
  /**
   * The edit form saved. Offers Undo (a toast) when only the status or only
   * the therapist changed, and returns whether it did, so the form can show
   * its own "saved" toast otherwise.
   */
  const editSaved = useCallback(
    (booking, updated) => {
      call('onReload');
      changed(booking?.id);
      sayPriceBack(updated);
      if (!booking || !updated || typeof updated !== 'object') return false;
      const statusChanged = updated.status != null && updated.status !== booking.status;
      const therapistChanged =
        updated.psychologist_id != null && updated.psychologist_id !== therapistIdOf(booking);
      // The server can undo one field changed on its own; offer that only.
      if (statusChanged && !therapistChanged) {
        offerEditUndo(booking, 'status', booking.status, updated);
        return true;
      }
      if (therapistChanged && !statusChanged) {
        offerEditUndo(booking, 'psychologist_id', therapistIdOf(booking), updated);
        return true;
      }
      return false;
    },
    [call, changed, offerEditUndo],
  );

  const bookNext = useCallback((booking) => openModal('bookNext', booking), [openModal]);
  /** The same from a row of the packages view, whose length is already the next session's. */
  const bookNextOfPackage = useCallback((pkg) => openModal('bookNextOfPackage', pkg), [openModal]);
  const bookedNext = useCallback(
    (booking) => {
      closeModal();
      call('onReload');
      changed(booking?.id);
    },
    [call, changed, closeModal],
  );

  const newBooking = useCallback(() => openModal('newBooking'), [openModal]);
  const addRecord = useCallback(() => openModal('addRecord'), [openModal]);
  const created = useCallback(
    (kind) => {
      call('onReload');
      changed(null);
      toast.success(kind === 'addRecord' ? 'Session record added.' : 'Booking created.');
    },
    [call, changed],
  );

  /* ------------------------------------------------- typed confirmations */

  const askCancelRefund = useCallback((booking) => {
    setConfirm({ kind: 'refund', booking });
    setConfirmOpen(true);
  }, []);
  const askDelete = useCallback((booking) => {
    setConfirm({ kind: 'delete', booking });
    setConfirmOpen(true);
  }, []);

  /** Cancel + refund. No Undo: a refund request goes to Operations. Throws on failure. */
  const cancelRefund = useCallback(
    async (booking) => {
      let res;
      try {
        res = ensureOk(await adminApi.cancelRefundSession(booking.id), 'Couldn’t cancel.');
      } catch (error) {
        toast.error('Couldn’t cancel and refund.', { description: error?.message });
        refused(booking, error);
        throw error;
      }
      call('onPatch', booking.id, { status: 'cancelled' });
      toast.success(res?.message || 'Session cancelled. The refund is waiting for Operations to approve.');
      call('onReload');
      changed(booking.id);
    },
    [call, changed, refused],
  );

  /** Delete (assessment sessions through their own endpoint). Throws on failure. */
  const deleteBooking = useCallback(
    async (booking) => {
      try {
        const isAssessment = booking.session_type === 'assessment' || booking.type === 'assessment';
        const res = isAssessment
          ? await adminApi.deleteAssessmentSession(booking.id)
          : await sessionsApi.deleteSession(booking.id);
        if (!res || res.success !== true) throw new Error(res?.message || 'Couldn’t delete the session.');
      } catch (error) {
        toast.error('Couldn’t delete the booking.', { description: error?.message || error?.error });
        refused(booking, error);
        throw error;
      }
      call('onRemoved', booking.id);
      toast.success(`${nameOf(booking)}: booking deleted`);
      changed(booking.id);
    },
    [call, changed, refused],
  );

  /* ------------------------------------------ the WhatsApp message again */

  const [again, setAgain] = useState(null); // { booking, to, question, seen }: koott-b's question
  const [againOpen, setAgainOpen] = useState(false);
  const asking = useRef(0);

  /**
   * koott-b sends the session as it is now, and a colleague may have moved it since this
   * drawer opened: the question names the session as it is read after koott-b asked.
   */
  const showQuestion = useCallback(async (mine, booking, to, error) => {
    const now = await loadBooking(booking.id, true);
    if (mine !== asking.current) return; // another one was asked since
    setAgain({ booking: now, to, question: error.message, seen: error.body.seen });
    setAgainOpen(true);
  }, []);

  /** Asks koott-b, which sends nothing yet and answers with the question to show. */
  const askWhatsappAgain = useCallback(async (booking, to) => {
    asking.current += 1;
    const mine = asking.current;
    try {
      await adminApi.whatsappAgain(booking.id, to);
    } catch (error) {
      try {
        if (error?.code !== 'ASK_FIRST' || !error.body?.seen) throw error;
        await showQuestion(mine, booking, to, error);
      } catch (failure) {
        if (mine === asking.current) toast.error('Nothing was sent again.', { description: failure?.message });
      }
    }
  }, [showQuestion]);

  /**
   * The yes. Throws while the question stays open: another message went since (the new
   * question is shown), or there was no answer at all (the same yes again is one message).
   */
  const sendWhatsappAgain = useCallback(async () => {
    const { booking, to, seen } = again;
    try {
      const res = await adminApi.whatsappAgain(booking.id, to, seen);
      toast.success(res?.message || 'WhatsApp took the message.');
    } catch (error) {
      if (error?.code === 'ASK_FIRST' && error.body?.seen) {
        try {
          await showQuestion(asking.current, booking, to, error);
        } catch (failure) {
          // The old question must not stay: it may name the wrong person or time.
          toast.error('Nothing was sent again.', { description: failure?.message });
          changed(booking.id);
          return;
        }
        throw error;
      }
      if (error?.status === 0) {
        toast.error('No answer from koott-b, so it is not known whether the message went.', {
          description: 'You can press “Send again” once more: it goes out only once.',
        });
        throw error;
      }
      // Its own words say what is known: not sent, may have arrived, or look again.
      // It stays until somebody closes it: it may ask them to do something first.
      if ([401, 403, 429].includes(error?.status)) toast.error('This press sent nothing.', { description: error?.message, duration: Infinity });
      else toast.error(error?.message, { duration: Infinity });
    }
    changed(booking.id);
  }, [again, changed, showQuestion]);

  /* ---------------------------------------------------------- the rest */

  const openMeet = useCallback((booking) => {
    const link = getMeetLink(booking);
    if (!link) {
      toast.error('No Google Meet link is available for this session yet.');
      return;
    }
    if (typeof window !== 'undefined') {
      window.open(link.startsWith('http') ? link : `https://${link}`, '_blank', 'noopener,noreferrer');
    }
  }, []);

  const view = useCallback((booking) => call('onOpen', booking), [call]);

  /* ------------------------------------------------------------ menus */

  const menuFor = useCallback(
    (booking, { inDrawer = false } = {}) => {
      if (!booking) return [];
      const can = allowedActions(booking);
      const items = [];
      const add = (id, label, icon, onAction, extra = {}) => items.push({ id, label, icon, onAction, ...extra });
      if (!inDrawer) add('view', 'View details', RiEyeLine, () => view(booking));
      if (can.meet && !inDrawer) add('meet', 'Open Meet', RiVideoOnLine, () => openMeet(booking));
      add('edit', 'Edit', RiEditLine, () => edit(booking));
      if (can.feedback && !inDrawer) add('feedback', 'View feedback', RiChat3Line, () => view(booking));
      if (can.message && !inDrawer) add('message', 'View message', RiMessage2Line, () => view(booking));
      if (can.bookNext) add('bookNext', 'Book next session', RiStackLine, () => bookNext(booking));
      if (can.reschedule) add('reschedule', 'Reschedule', RiCalendarScheduleLine, () => reschedule(booking));
      if (can.complete && canComplete) add('complete', 'Mark complete', RiCheckboxCircleLine, () => markComplete(booking));
      if (can.noShow) {
        add('noShowClient', 'No-show: client didn’t join', RiUserUnfollowLine, () => markNoShow(booking, 'client'));
        add('noShowTherapist', 'No-show: therapist didn’t join', RiUserForbidLine, () => markNoShow(booking, 'therapist'));
      }
      if (can.transfer) add('transfer', 'Transfer therapist', RiArrowLeftRightLine, () => transfer(booking));
      if (can.whatsappAgain && inDrawer) {
        add('whatsappClient', 'WhatsApp again: client', RiWhatsappLine, () => askWhatsappAgain(booking, 'client'));
        add('whatsappTherapist', 'WhatsApp again: therapist', RiWhatsappLine, () => askWhatsappAgain(booking, 'therapist'));
      }
      if (can.hold) add('hold', 'Put on hold (no refund)', RiPauseCircleLine, () => putOnHold(booking));
      if (can.cancelRefund) add('cancelRefund', 'Cancel + refund', RiRefund2Line, () => askCancelRefund(booking), { isDanger: true });
      add('delete', 'Delete', RiDeleteBinLine, () => askDelete(booking), { isDanger: true });
      return items;
    },
    [view, openMeet, edit, bookNext, reschedule, markComplete, canComplete, markNoShow, transfer, putOnHold, askWhatsappAgain, askCancelRefund, askDelete],
  );

  /** The one action shown on the row (D6): what the booking most needs next. */
  const primaryFor = useCallback(
    (booking) => {
      if (!booking) return null;
      const can = allowedActions(booking);
      if (can.complete && canComplete && isPastDue(booking)) {
        return { id: 'complete', label: 'Mark complete', icon: RiCheckboxCircleLine, onAction: () => markComplete(booking) };
      }
      if (booking.status === 'completed' && can.bookNext) {
        return { id: 'bookNext', label: 'Book next', icon: RiStackLine, onAction: () => bookNext(booking) };
      }
      return null;
    },
    [markComplete, canComplete, bookNext],
  );

  return {
    // state
    modal,
    closeModal,
    confirm,
    confirmOpen,
    setConfirmOpen,
    version,
    // actions
    view,
    openMeet,
    markComplete,
    completeSession,
    markNoShow,
    putOnHold,
    reschedule,
    rescheduled,
    transfer,
    transferred,
    edit,
    editSaved,
    bookNext,
    bookNextOfPackage,
    bookedNext,
    refused,
    newBooking,
    addRecord,
    created,
    askCancelRefund,
    cancelRefund,
    askDelete,
    deleteBooking,
    again,
    againOpen,
    setAgainOpen,
    askWhatsappAgain,
    sendWhatsappAgain,
    // builders
    menuFor,
    primaryFor,
  };
}
