'use client';

/**
 * Booking's state and behaviour (story 3.3), moved from BookingFlow.jsx. What
 * changes is only what the ticket changes: the slot step is inline (no Immediate /
 * Schedule-for-later cards, B1), times show in a chosen zone that defaults to IST
 * (B5), Booking for runs on every booking (B4), in-person needs no call mode (B6),
 * the bill can carry GST (B2). The order, Razorpay, confirm, analytics, the draft
 * and deep links behave as before (usePayment holds the money path).
 *
 * The 31 Dec design (Figma 10901:6990) changed the order: kind → time → plan → the number
 * and code, only for someone not signed in → Review. Booking is for the person paying, by
 * video unless In person is switched on at the time step; how to meet changes on Review.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { clientReads } from '@/lib/api/client';
import { useApi } from '@/lib/api/useApi';
import { isPlanPurchase, planLeft, planOffersFor } from '@/lib/planPurchases';
import { publicApi } from '@/lib/api/public';
import { clearDraft, loadDraft, saveDraft } from '@/lib/bookingDraft';
import { EMPTY_ABOUT, yearFromAge } from '@/components/features/login/AboutYouForm';
import { track, trackPopup } from '@/analytics';
import { showToast } from '@/components/primitives/Toast';
import { ms, prefersReducedMotion } from '@/lib/motion';
import { loadBookingPackages, loadBookingTherapist, loadBookingTherapists } from '@/lib/bookingData';
import { DEFAULT_ZONE_ID, zoneById } from '@/lib/bookingZones';
import {
  SESSION_LENGTH_LABEL, addDays, dayKey, earliestSlots, fetchSlots, fromYmd,
  isPsychiatristRecord, istToInstant, timeLabel, toTimeOfDay, ymd,
} from '@/lib/sessionSlots';
import { lengthLabel, nextOfPackage, sessionLength } from '@/lib/sessionLengths';
import { bookingRefusal, isBookable } from '@/lib/notBookable';
import { goBack, therapistProfileHref } from '@/lib/clientJourney';
import { VERIFIED_FOR_MS, VERIFIED_KEY } from './BookingGate';
import {
  EMPTY_SOMEONE, PSYCHIATRY_KINDS, STEP_EVENT, THERAPY_KINDS, TYPE_LABEL, isPsychiatryKind, itemKindOf, planFitsKind,
  readType, singlePriceFor, usablePhone,
} from './constants';
import { isFreeThen, samePlan } from './change/whoIsFree';
import { bookingSlug } from '@/lib/therapistSlug';
import { usePayment } from './usePayment';
import { useBookedMoveOn } from './states/useBookedMoveOn';
import { therapistPhoto } from '@/lib/therapistPhoto';

const monthOf = (key) => { const d = fromYmd(key); return new Date(d.getFullYear(), d.getMonth(), 1); };
const sameStart = (a, b) => new Date(a.startsAt).getTime() === new Date(b.startsAt).getTime();
/** The strip is today and the 13 days after it; when all of it is taken, this many more are looked through. */
const STRIP_DAYS = 14;
const LATER_DAYS = 45;
const freeIn = (map) => Object.values(map).some((list) => list.length);
/** Whether the therapist meets in person too (session_modes: staff store 'offline'). */
const meetsInPerson = (t) => (Array.isArray(t?.session_modes) ? t.session_modes : [])
  .some((m) => ['offline', 'in_person', 'in-person'].includes(String(m).toLowerCase()));
/** The kind of session a held package's next session is. */
const heldKind = (row) => (nextOfPackage(row).type === 'couple' ? 'couple' : readType(row.package || {}).kind);
const without = (map, lostAt) => Object.fromEntries(
  Object.entries(map).map(([k, list]) => [k, list.filter((s) => new Date(s.startsAt).getTime() !== lostAt)]),
);

/** The order's details, with what is still empty filled from the account. */
const withAccount = (a, user) => {
  const p = user.profile || {};
  const fullName = [p.first_name, p.last_name].filter((s) => s && s !== 'Pending').join(' ').trim() || user.name || '';
  return {
    ...a,
    name: a.name || fullName,
    email: a.email || user.email || '',
    year: a.year || (p.year_of_birth ? String(p.year_of_birth) : yearFromAge(p.age)),
    gender: a.gender || p.gender || '',
    emergency: a.emergency || p.emergency_contact || '',
  };
};

/**
 * `own`: a client's own therapist, read on the server with their cookie (story 2.4: hidden
 * from the public list, so not looked for there), and `ownPackage`, the ?package= of that page.
 */
export function useBookingFlow(openedSlug, { own = null, ownPackage = null } = {}) {
  const router = useRouter();
  /* Whose address the page is at. It starts as the page's own and only changes with
     changeTherapist, which writes the new one over it: nothing is read again for that. */
  const [slug, setSlug] = useState(openedSlug);
  const { user, isAuthenticated, isLoading: authLoading, login, logout } = useAuth();
  const signedIn = Boolean(user);

  /* The zone the times are shown in: IST for everyone until they choose (B5). */
  const [zoneId, setZoneId] = useState(DEFAULT_ZONE_ID);
  const tz = zoneById(zoneId).tz;
  const todayKey = dayKey(new Date().toISOString(), tz);

  const [step, setStep] = useState(0);
  // Arrived on the date step from the profile's Book bar (?type=&step=date, D3.3): the
  // visitor never saw the kinds, so Back from the time leaves booking (story 3.12: Back is
  // the screen before).
  const [fromDateStep, setFromDateStep] = useState(false);
  const [therapist, setTherapist] = useState(own);
  const [packages, setPackages] = useState([]);
  const [packagesRead, setPackagesRead] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const [tax, setTax] = useState(null);

  const [kind, setKind] = useState(null);
  const [month, setMonth] = useState(() => monthOf(todayKey));
  const [openDays, setOpenDays] = useState({});
  const [daysBusy, setDaysBusy] = useState(true);
  const [daysErr, setDaysErr] = useState(false);
  const [day, setDay] = useState(null);
  const [slot, setSlot] = useState(null);
  // The strip's fortnight of free starts, fetched on its own (the month fetch covers
  // only the visible month).
  const [soonMap, setSoonMap] = useState({});
  const [soonBusy, setSoonBusy] = useState(true);
  const [soonErr, setSoonErr] = useState(false);
  const [soonReload, setSoonReload] = useState(0);
  const [daysKind, setDaysKind] = useState(null);
  const [soonKind, setSoonKind] = useState(null);
  const [plan, setPlan] = useState(null);
  const [pendingPlanId, setPendingPlanId] = useState(null);
  const [verifyRestoredSlot, setVerifyRestoredSlot] = useState(false);
  const [lengthChanged, setLengthChanged] = useState(false); // since the slot was picked
  // Not yet known whether a session of the plan's length starts then: nothing is paid or booked with it.
  const slotUnchecked = Boolean(slot) && verifyRestoredSlot && lengthChanged;
  const [slotNotice, setSlotNotice] = useState('');
  const [lostSlot, setLostSlot] = useState(null);
  // The slot was lost (taken, or too short for the plan) after a plan was chosen: with a new
  // time, booking goes on from the plan already chosen.
  const planKept = useRef(false);
  /* On to the number or Review once everything about the choice is known: 'picked' (a plan was
     just tapped) or 'resumed' (a link or a kept booking: the number is not asked on arrival). */
  const [goOn, setGoOn] = useState(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  // A tap draws its outline (160 ms), then the step moves on.
  const [moving, setMoving] = useState(false);
  const moveTimer = useRef(null);
  useEffect(() => () => clearTimeout(moveTimer.current), []);
  const afterOutline = (go) => {
    clearTimeout(moveTimer.current);
    setMoving(true);
    moveTimer.current = setTimeout(() => { setMoving(false); go(); }, prefersReducedMotion() ? 0 : ms.press);
  };
  const [about, setAbout] = useState({ ...EMPTY_ABOUT, emergency: '' });
  const [authOpen, setAuthOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editShown, setEditShown] = useState(null);
  useEffect(() => { if (editing) setEditShown(editing); }, [editing]);
  const [couponOpen, setCouponOpen] = useState(false);
  const [zoneOpen, setZoneOpen] = useState(false);

  const [packageParam, setPackageParam] = useState(ownPackage);
  /* No booking can be made here (story 2.4): the therapist takes none, or koott-b said so
     when asked. { text, paid } or null; nothing is loaded, kept or paid for then. */
  const [refused, setRefused] = useState(null);
  const closed = refused || bookingRefusal(therapist, Boolean(packageParam));
  // A time that came with ?package= (Home's Quick rebook): straight to Review with it.
  const linkedSlot = useRef(false);
  const [verified, setVerified] = useState(null);
  const [authFor, setAuthFor] = useState('pay');
  // Online by video, unless it is changed (31 Dec design).
  const [chosenPlace, setSessionPlace] = useState('online');
  const [chosenMode, setSessionMode] = useState('video');
  const canMeetInPerson = meetsInPerson(therapist);
  const sessionPlace = canMeetInPerson ? chosenPlace : 'online';
  const sessionMode = sessionPlace === 'in_person' ? null : (chosenMode || 'video');

  // The number and code are asked of anyone who is not a signed-in client with a number.
  const isClient = user?.role === 'client';
  const accountPhone = usablePhone(user?.profile?.phone_number || user?.phone_number);
  const needsPhone = !(isAuthenticated() && isClient && (accountPhone || verified));
  // Staff, therapists and admins can't book: the plan step says so.
  const nonClientSignedIn = isAuthenticated() && Boolean(user?.role) && !isClient;
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(VERIFIED_KEY) || 'null');
      if (saved?.token && Date.now() - saved.at < VERIFIED_FOR_MS) setVerified({ phone: saved.phone, token: saved.token });
    } catch (_) { /* private mode */ }
  }, []);

  const toReview = () => {
    track('details_completed', {}, { psychologistId: therapist?.id });
    setStep(4);
  };
  /* The number checked out (and a new person's name and email are saved): Review. */
  const phoneDone = (r) => {
    if (r.auth?.user) login(r.auth.user, { remember: true, method: 'phone' });
    if (r.auth?.user?.role === 'client') setAbout((a) => withAccount(a, r.auth.user));
    if (r.about) setAbout((a) => ({ ...a, ...r.about }));
    const v = { phone: r.phone, token: r.token };
    setVerified(v);
    try { sessionStorage.setItem(VERIFIED_KEY, JSON.stringify({ ...v, at: Date.now() })); } catch (_) { /* private mode */ }
    setPhoneOpen(false);
    if (step !== 4 && plan && slot) toReview();
  };
  const forgetVerified = () => {
    setVerified(null);
    try { sessionStorage.removeItem(VERIFIED_KEY); } catch (_) { /* private mode */ }
  };

  // Signed in: the order's details are filled from the account.
  useEffect(() => {
    if (!user || user.role !== 'client') return;
    setAbout((a) => withAccount(a, user));
  }, [user]);

  // Deep links (?package=, ?type=&date=&time=&plan=, ?type=&step=date) and the saved draft.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const p = new URLSearchParams(window.location.search);
    const type = p.get('type');
    if (type && SESSION_LENGTH_LABEL[type]) setKind(type);
    const d = p.get('date');
    const t = toTimeOfDay(p.get('time'));
    const startsAt = d && t ? istToInstant(d, t) : null;
    if (p.get('package')) {
      setPackageParam(p.get('package'));
      if (!startsAt || new Date(startsAt) < new Date()) return;
      linkedSlot.current = true;
      setSlot({ date: d, time: t, startsAt });
      setDay(dayKey(startsAt, tz));
      setMonth(monthOf(dayKey(startsAt, tz)));
      setVerifyRestoredSlot(true);
      return;
    }
    // The profile's Book bar (18 Dec, P3): straight to the date step for its type.
    if (!startsAt && p.get('step') === 'date' && type && SESSION_LENGTH_LABEL[type]) { setFromDateStep(true); setStep(1); return; }
    if (!startsAt) {
      // This visitor's unfinished booking with this therapist (lib/bookingDraft), at the
      // step they left. What is missing decides: no time → the times, no plan → the plans.
      // A booking kept from before the 31 Dec order (its steps 2 and 3) resumes the same way.
      const draft = loadDraft();
      if (!draft || draft.slug !== openedSlug) return;
      const draftTz = zoneById(draft.zone).tz;
      const known = Boolean(draft.kind && SESSION_LENGTH_LABEL[draft.kind]);
      if (draft.zone) setZoneId(zoneById(draft.zone).id);
      if (known) setKind(draft.kind);
      if (draft.place === 'in_person') setSessionPlace('in_person');
      if (draft.planId) setPendingPlanId(draft.planId);
      if (draft.slot?.startsAt) {
        const key = dayKey(draft.slot.startsAt, draftTz);
        setSlot(draft.slot);
        setDay(key);
        setMonth(monthOf(key));
        setVerifyRestoredSlot(true);
        if (!known) return;
        setStep(draft.step === 1 ? 1 : 2);
        if (draft.planId && draft.step > 2) setGoOn('resumed');
        return;
      }
      if (draft.slotPassed) { setSlotNotice('passed'); setLostSlot(draft.previousSlot || null); }
      if (known) setStep(1);
      return;
    }
    if (new Date(startsAt) < new Date()) return;
    const key = dayKey(startsAt, tz);
    const planFromUrl = p.get('plan');
    setSlot({ date: d, time: t, startsAt });
    setDay(key);
    setMonth(monthOf(key));
    setVerifyRestoredSlot(true);
    if (planFromUrl) setPendingPlanId(planFromUrl);
    if (planFromUrl) setGoOn('resumed');
    setStep(planFromUrl || (type && SESSION_LENGTH_LABEL[type]) ? 2 : 0);
  }, [openedSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const found = own || await loadBookingTherapist(openedSlug);
        if (off) return;
        if (!found) { setLoadErr('We could not find that therapist.'); return; }
        setTherapist(found);
        // Nothing new is sold here, so there are no plans to show (story 2.4).
        const rows = isBookable(found) ? await loadBookingPackages(found.id) : [];
        if (!off) { setPackages(rows); setPackagesRead(true); }
      } catch (_) {
        if (!off) setLoadErr('We could not load this booking page just now.');
      }
    })();
    return () => { off = true; };
  }, [openedSlug, own]);

  // GST (koott-b 3.14): the line Review shows. Off when it cannot be read.
  useEffect(() => {
    let off = false;
    publicApi.tax.setting()
      .then((json) => { if (!off) setTax(json?.data || null); })
      .catch(() => { if (!off) setTax(null); });
    return () => { off = true; };
  }, []);

  // The length and the free starts asked for: the kind's, and a child specialist's plan's own
  // once it is chosen or held (?package=), since her lengths are none of the kinds (story
  // 5.8). koott-b from before that story answers her types with the 50-minute starts it also
  // answers for the kind, so there is nothing else to ask for then. A held package brings the
  // length its next session gets, when koott-b sends it (usePayment).
  const childPlan = /^cs_/.test(plan?.package_type || '') ? plan.package_type : null;
  const { minutes, type } = sessionLength({ package_type: childPlan || kind, session_minutes: plan?.session_minutes });
  const slotKind = kind && type;
  /* Whose free starts, of what length and by whose clock: an answer for another is never shown. */
  const readFor = `${therapist?.id}|${slotKind}|${tz}`;

  const noTimes = Boolean(closed);
  // Free starts for the visible month, keyed by the zone's day.
  useEffect(() => {
    if (!therapist || !kind || noTimes) return undefined;
    let off = false;
    const from = ymd(new Date(month.getFullYear(), month.getMonth(), 1));
    const to = ymd(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    setDaysBusy(true);
    setDaysErr(false);
    fetchSlots(therapist.id, from, to, slotKind, tz)
      .then((map) => { if (!off) { setOpenDays(map); setDaysKind(readFor); } })
      .catch(() => { if (!off) { setOpenDays({}); setDaysKind(readFor); setDaysErr(true); } })
      .finally(() => { if (!off) setDaysBusy(false); });
    return () => { off = true; };
  }, [therapist, month, kind, slotKind, tz, noTimes]);

  // The strip: today and the 13 days after it, in the zone.
  useEffect(() => {
    if (!therapist || !kind || noTimes) return undefined;
    let off = false;
    setSoonBusy(true);
    setSoonErr(false);
    fetchSlots(therapist.id, todayKey, addDays(todayKey, STRIP_DAYS - 1), slotKind, tz)
      .then((map) => { if (!off) { setSoonMap(map); setSoonKind(readFor); } })
      .catch(() => { if (!off) { setSoonMap({}); setSoonKind(readFor); setSoonErr(true); } })
      .finally(() => { if (!off) setSoonBusy(false); });
    return () => { off = true; };
  }, [therapist, kind, slotKind, tz, todayKey, soonReload, noTimes]);

  // Other people book too: the free times are re-read every 30 s and when the tab comes
  // back, quietly, so a time someone else just took disappears.
  const [liveTick, setLiveTick] = useState(0);
  useEffect(() => {
    const bump = () => { if (document.visibilityState === 'visible') setLiveTick((n) => n + 1); };
    const timer = setInterval(bump, 30 * 1000);
    document.addEventListener('visibilitychange', bump);
    window.addEventListener('focus', bump);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', bump);
      window.removeEventListener('focus', bump);
    };
  }, []);
  const [liveChecked, setLiveChecked] = useState(0);

  /* What one session of the chosen plan costs on its own: the bill's "x ₹…" and its saving.
     With no single to compare with, the pack's own price per session (so nothing is "saved"). */
  const singleOf = (p) => singlePriceFor(p, packages, therapist);
  const forThisType = packages.filter((p) => planFitsKind(p, kind));
  const singles = forThisType.filter((p) => readType(p).sessions === 1);
  const bundles = forThisType.filter((p) => readType(p).sessions > 1);
  const unit = plan && !plan.fromPlan
    ? singleOf(plan) || Number(plan.price || 0) / (readType(plan).sessions || 1)
    : Number(singles[0]?.price || therapist?.individual_session_price || therapist?.price) || 0;

  const payment = usePayment({
    therapist, name: therapist ? (therapist.name || `${therapist.first_name || ''} ${therapist.last_name || ''}`.trim()) : '',
    unitPrice: unit,
    slot, plan, kind, about, verified, accountPhone, sessionMode, sessionPlace, who: 'myself', someone: EMPTY_SOMEONE,
    packageParam, authLoading, signedIn, isAuthenticated, user, setKind, setPlan, setStep, setAuthFor, setAuthOpen,
    // koott-b wants the number checked again: asked over Review.
    slotUnchecked, forgetVerified: () => { forgetVerified(); setPhoneOpen(true); }, step, closed: Boolean(closed), onRefused: setRefused, linkedSlot, onSlotTaken: (s) => {
      const lostAt = new Date(s.startsAt).getTime();
      setOpenDays((prev) => without(prev, lostAt));
      setSoonMap((prev) => without(prev, lostAt));
      planKept.current = true;
      setLostSlot(s); setSlot(null); setGoOn(null); setStep(1); setSlotNotice('taken');
    },
  });
  const { paying, confirming, booked, pkgMode, paidDone } = payment;

  /* Booked plays in two beats (sparkle, then the check), then moves on to the new
     session's page by itself (story 4.2, the shared useBookedMoveOn; 4.4 owns the motion). */
  const bookedMove = useBookedMoveOn({ booked: paidDone, sessionId: paidDone?.sessionId, router });

  // The re-reads run on the tick alone, so an answer asked for before the plan, the zone or
  // the month was changed can still come: it is another list's, and dropped.
  const daysFor = `${readFor}|${ymd(month)}`;
  const soonFor = `${readFor}|${todayKey}`;
  const wanted = useRef({});
  useEffect(() => { wanted.current = { daysFor, soonFor }; }, [daysFor, soonFor]);
  useEffect(() => {
    if (!therapist || !kind || noTimes || !liveTick || daysBusy || paying || confirming || booked) return undefined;
    let off = false;
    const from = ymd(new Date(month.getFullYear(), month.getMonth(), 1));
    const to = ymd(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    fetchSlots(therapist.id, from, to, slotKind, tz)
      .then((map) => { if (!off && wanted.current.daysFor === daysFor) { setOpenDays(map); setDaysKind(readFor); setDaysErr(false); setLiveChecked((n) => n + 1); } })
      .catch(() => { /* keep what is shown; the next tick tries again */ });
    return () => { off = true; };
  }, [liveTick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!therapist || !kind || noTimes || !liveTick || soonBusy || paying || confirming || booked) return undefined;
    let off = false;
    fetchSlots(therapist.id, todayKey, addDays(todayKey, STRIP_DAYS - 1), slotKind, tz)
      .then((map) => { if (!off && wanted.current.soonFor === soonFor) { setSoonMap(map); setSoonKind(readFor); setSoonErr(false); } })
      .catch(() => { /* keep what is shown; the next tick tries again */ });
    return () => { off = true; };
  }, [liveTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // The picked time was taken by someone else after a re-read: back to the slot step with
  // the "just booked" notice. Only judged when the loaded month holds that day, and not one
  // that still waits to be checked for the plan's length (below).
  useEffect(() => {
    if (!liveChecked || !slot || slotUnchecked || !day || step < 1 || phoneOpen || paying || confirming || booked || slotNotice) return;
    const local = fromYmd(day);
    if (local.getFullYear() !== month.getFullYear() || local.getMonth() !== month.getMonth()) return;
    if (!(openDays[day] || []).some((s) => sameStart(s, slot))) {
      planKept.current = step > 1;
      setLostSlot(slot); setSlot(null); setGoOn(null); setEditing(null); setStep(1); setSlotNotice('taken');
    }
  }, [liveChecked]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------------------- derived --------------------------------- */

  const name = therapist
    ? (therapist.name || `${therapist.first_name || ''} ${therapist.last_name || ''}`.trim())
    : '';
  const daysStale = daysKind !== readFor;
  const soonStale = soonKind !== readFor;
  const freeOn = (key) => (!soonStale && soonMap[key]) || (!daysStale && openDays[key]) || [];
  const stripBusy = soonBusy || soonStale;
  const stripDays = useMemo(() => Array.from({ length: STRIP_DAYS }, (_, i) => addDays(todayKey, i)), [todayKey]);
  const dayBusy = Boolean(day) && !stripDays.includes(day) && (daysBusy || daysStale);

  /* The whole fortnight is taken: is there anything later? The first later day is shown then;
     with none, the therapist is fully booked (Figma 10901:8281). */
  const stripEmpty = !stripBusy && !soonErr && Boolean(kind) && !noTimes && !freeIn(soonMap);
  const [later, setLater] = useState({ key: '', first: null, err: false });
  useEffect(() => {
    if (!therapist || !stripEmpty || later.key === soonFor) return undefined;
    let off = false;
    fetchSlots(therapist.id, addDays(todayKey, STRIP_DAYS), addDays(todayKey, STRIP_DAYS + LATER_DAYS - 1), slotKind, tz)
      .then((map) => { if (!off) setLater({ key: soonFor, first: earliestSlots(map, 1, new Date().toISOString())[0] || null, err: false }); })
      .catch(() => { if (!off) setLater({ key: soonFor, first: null, err: true }); });
    return () => { off = true; };
  }, [therapist, stripEmpty, later.key, soonFor, todayKey, slotKind, tz]);
  const laterRead = later.key === soonFor;
  const fullyBooked = stripEmpty && laterRead && !later.first && !later.err;
  const timesBusy = stripBusy || (stripEmpty && !laterRead);

  const isPsychiatrist = isPsychiatristRecord(therapist);
  const typeChoices = isPsychiatrist ? PSYCHIATRY_KINDS : THERAPY_KINDS;
  const oneKind = typeChoices.length === 1;

  // One kind only: its screen is skipped. Times are first offered for the shorter length.
  useEffect(() => {
    if (!therapist || !oneKind || closed || packageParam) return;
    if (!kind) {
      setKind(typeChoices[0].id);
      if (slot) setVerifyRestoredSlot(true);
    }
    if (step === 0) setStep(slot ? 2 : 1);
  }, [therapist, oneKind, typeChoices, closed, packageParam, kind, slot, step]);

  useEffect(() => {
    if (!therapist || !kind) return;
    if (isPsychiatrist !== isPsychiatryKind(kind)) { setKind(null); setSlot(null); setDay(null); setGoOn(null); setStep(0); }
  }, [therapist, isPsychiatrist, kind]);

  /* Story 8.2: a signed-in client's plans bought on Pricing, offered on the plan step
     ("<plan name> · <n> left") only where koott-b would take them: an individual
     session with a therapist the plan covers (unbound and the type bought, or bound to
     this therapist), not ended, sessions left. So is a pack bought from this therapist, for
     its own kind of session (31 Dec design, 10901:8704). Not on the package path (?package=). */
  const ownedRead = useApi(isClient && therapist && !packageParam ? clientReads.packages : null);
  const ownedRows = ownedRead.data?.data?.clientPackages;
  const planOffers = useMemo(() => {
    const packs = (Array.isArray(ownedRows) ? ownedRows : []).filter((row) => !isPlanPurchase(row) && planLeft(row) > 0
      && String(row.psychologist?.id || row.psychologist_id) === String(therapist?.id)
      && !(row.valid_until && new Date(row.valid_until) < new Date())
      && (heldKind(row) === kind || (isPsychiatryKind(heldKind(row)) && isPsychiatryKind(kind))));
    return [...packs, ...(kind === 'individual' ? planOffersFor(ownedRows, therapist) : [])];
  }, [ownedRows, therapist, kind]);

  // On the slot step with no day yet: the soonest day with a free time, else today.
  useEffect(() => {
    if (day || timesBusy) return;
    const first = earliestSlots(soonMap, 1, new Date().toISOString())[0] || later.first;
    const key = first ? dayKey(first.startsAt, tz) : todayKey;
    setDay(key);
    setMonth(monthOf(key));
  }, [day, timesBusy, soonMap, later.first, tz, todayKey]);

  // The plan chosen has another length than the times the slot was picked from: it is only
  // kept if this length starts then too.
  const [pickedFor, setPickedFor] = useState(slotKind);
  if (pickedFor !== slotKind) {
    setPickedFor(slotKind);
    if (slot && pickedFor) { setVerifyRestoredSlot(true); setLengthChanged(true); }
  }

  // A restored time must still be free; if not, back to the slot step with a notice. One that
  // only does not fit the plan chosen after it goes back without: nobody took it. A restored
  // plan says which length to judge by, so the time waits for it. When the free times could
  // not be read, a time of the same length is kept as it is; one of another length waits for
  // the next read.
  useEffect(() => {
    if (!verifyRestoredSlot || moving || daysBusy || daysStale) return;
    if (pendingPlanId && (packages.length || !packagesRead)) return;
    if (daysErr && slotUnchecked) return;
    setVerifyRestoredSlot(false);
    setLengthChanged(false);
    if (daysErr || !slot || !day) return;
    if (!(openDays[day] || []).some((s) => sameStart(s, slot))) {
      planKept.current = Boolean(plan);
      setSlot(null); setGoOn(null); setEditing(null); setStep(1);
      if (!lengthChanged) { setLostSlot(slot); setSlotNotice('taken'); }
    }
  }, [verifyRestoredSlot, moving, lengthChanged, slotUnchecked, pendingPlanId, packages, packagesRead, daysBusy, daysErr, openDays, slot, day, daysStale, plan]);

  // The time is there and so is the plan: the number for whoever still has to give it, else Review.
  useEffect(() => {
    if (!goOn || moving || authLoading || !therapist || pendingPlanId) return;
    if (plan && slot && slotUnchecked && !(daysErr && !daysBusy && !daysStale)) return; // its length is being checked
    setGoOn(null);
    if (!plan) return;
    if (!slot) { planKept.current = true; setStep(1); return; }
    if (goOn === 'picked' && nonClientSignedIn) return; // the plan step says why
    if (!needsPhone) toReview();
    else if (goOn === 'picked') setPhoneOpen(true);
  }, [goOn, moving, authLoading, therapist, pendingPlanId, plan, slot, slotUnchecked, daysErr, daysBusy, daysStale, nonClientSignedIn, needsPhone]); // eslint-disable-line react-hooks/exhaustive-deps

  /* After a time: a package goes to Review, everyone else to the plans. A plan already chosen
     when the time before it was lost still stands. */
  const afterSlot = () => {
    const kept = planKept.current && plan;
    planKept.current = false;
    if (pkgMode) { setStep(4); return; }
    if (kept && !needsPhone && !nonClientSignedIn) { toReview(); return; }
    setStep(2);
    if (kept) setGoOn('picked');
  };
  const showDay = (key) => {
    setDay(key);
    setMonth(monthOf(key));
  };
  /* A time pill is the answer to the time step (no Continue in Figma 10901:7329). */
  const chooseSlot = (x) => {
    if (!x || moving) return;
    setSlot(x);
    // Only times of the length asked for now are offered: nothing is left to check.
    setVerifyRestoredSlot(false);
    setLengthChanged(false);
    showDay(dayKey(x.startsAt, tz));
    if (slotNotice) trackPopup('slot_unavailable', 'pick_another');
    setSlotNotice('');
    setLostSlot(null);
    track('slot_selected', {}, { psychologistId: therapist?.id });
    afterOutline(() => { if (editing === 'slot') setEditing(null); else afterSlot(); });
  };
  /* Continue, shown when coming back to a time already picked (10901:7505). */
  const continueWithSlot = () => { if (slot && !slotUnchecked && !moving) afterSlot(); };
  const chooseZone = (id) => {
    const next = zoneById(id);
    setZoneId(next.id);
    setZoneOpen(false);
    if (slot) showDay(dayKey(slot.startsAt, next.tz)); else setDay(null);
  };

  useEffect(() => {
    if (!pendingPlanId || (!packages.length && (closed || !packagesRead))) return;
    const p = packages.find((x) => String(x.id) === String(pendingPlanId));
    if (p) {
      setPlan(p);
      const k = readType(p).kind;
      if (k && SESSION_LENGTH_LABEL[k]) setKind(k);
    } else setStep((s) => Math.min(s, 2));
    setPendingPlanId(null);
  }, [pendingPlanId, packages, packagesRead, closed]);

  // The unfinished booking, in this browser only (lib/bookingDraft): choices, the zone
  // and online or in person — nothing personal.
  useEffect(() => {
    if (!therapist || closed || step < 1 || pendingPlanId || packageParam || pkgMode) return;
    const sessions = plan ? (readType(plan).sessions || 1) : 0;
    saveDraft({
      slug,
      therapistId: therapist.id,
      therapist: { name, role: therapist.designation || '', photo: therapistPhoto(therapist) },
      kind,
      kindLabel: kind ? `${TYPE_LABEL[kind]} · ${lengthLabel(minutes)}` : '',
      slot: slot ? { date: slot.date, time: slot.time, startsAt: slot.startsAt } : null,
      planId: plan?.id || null,
      planLabel: plan ? (sessions === 1 ? 'Single session' : `${sessions} sessions`) : '',
      price: plan?.price ?? null,
      step,
      zone: zoneId,
      place: sessionPlace,
    });
  }, [therapist, step, kind, slot, plan, slug, name, pendingPlanId, zoneId, sessionPlace]); // eslint-disable-line react-hooks/exhaustive-deps

  // Whoever reaches Review has an account with a name and an email; staff can't book.
  const aboutReady = !nonClientSignedIn;

  /* "Leaving already?": a click on a link that leaves an unfinished booking asks once. */
  const [leaveAsk, setLeaveAsk] = useState(null);
  const [leaveAsked, setLeaveAsked] = useState(false);
  const inBooking = !closed && !paidDone && !booked && !authLoading && !pkgMode
    && (step >= 2 || !!slot || (step === 1 && !fromDateStep && !oneKind));
  useEffect(() => {
    if (!inBooking || leaveAsked) return undefined;
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.closest('[data-booking-flow]') || a.target === '_blank') return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      e.koottHeld = true;
      setLeaveAsk({ href: url.pathname + url.search + url.hash });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [inBooking, leaveAsked]);
  const stayHere = () => { setLeaveAsk(null); setLeaveAsked(true); };
  const leaveTo = () => { const to = leaveAsk.href; clearDraft(); setLeaveAsk(null); setLeaveAsked(true); router.push(to); };
  useEffect(() => { if (step === 4) setLeaveAsked(false); }, [step]);

  /* Leaving booking (story 3.12): back through in-app history, else this therapist's
     profile (never off Koott). The first step's Back and closing the number check. */
  const leave = () => goBack(router, therapist ? therapistProfileHref(therapist) : `/service-page/${slug}`);
  const back = () => {
    // The Failed state (story 4.3): Back closes it onto Review, choices kept; the
    // step under it never changes while it shows.
    if (payment.payFailed) { payment.closeFailed(); return; }
    if (changing) { setChangeOpen(false); return; }
    setGoOn(null);
    planKept.current = false;
    if (pkgMode?.chosenOnStep) { payment.leavePlanMode(); return; }
    if (pkgMode) { if (step <= 1) leave(); else setStep(1); return; }
    if (step === 0) leave();
    else if (step === 1) { if (fromDateStep || oneKind) leave(); else setStep(0); }
    else if (step === 2) setStep(1);
    else setStep(2);
  };

  /* ── Change therapist, from Review (1 Jan 2027 design; Figma 11001:10342, 10440) ──
     Nothing is paid yet, so this only moves the choices to another therapist: the same time
     when they are free then, and their own plan for the same kind and number of sessions, at
     their price. The bill, the order and the hold all read `therapist` and `plan`, so they
     move together (useSlotHold asks again for the new pair; koott-b keeps one hold per client
     and moves it). A kept coupon is checked again for the new price, as with any plan. */
  const [changeOpen, setChangeOpen] = useState(false);
  const canChangeTherapist = Boolean(therapist && slot && kind) && !own && !packageParam && !pkgMode && !closed && !slotUnchecked;
  const changing = changeOpen && step === 4 && Boolean(slot);
  if (changeOpen && !changing) setChangeOpen(false);
  /** '' once the booking is with `next`; else what to say on the list, and nothing has changed. */
  const changeTherapist = async (next) => {
    if (!canChangeTherapist || paying || payment.payStage) return '';
    const first = next.first_name || next.name || 'this therapist';
    let rows;
    let free;
    let list;
    let match;
    try {
      [rows, list] = await Promise.all([loadBookingPackages(next.id), loadBookingTherapists()]);
      match = samePlan(rows, plan);
      const child = /^cs_/.test(match?.package_type || '') ? match.package_type : null;
      // Always asked of koott-b now: the list may be minutes old.
      free = await isFreeThen(next.id, slot, sessionLength({ package_type: child || kind, session_minutes: match?.session_minutes }).type);
    } catch (_) {
      return `We could not check ${first}’s times and plans just now. Please try again.`;
    }
    if (changeNow.current !== slot) return ''; // gone back, or the time was lost meanwhile
    const to = bookingSlug(list, next);
    try {
      // Over the old address, so that Back leaves booking as before.
      window.history.replaceState(null, '', `/book/${to}`);
    } catch (_) { /* the address stays; the booking is still with the new therapist */ }
    setSlug(to);
    setTherapist(next);
    setPackages(rows);
    setPackagesRead(true);
    setPlan(match);
    setVerifyRestoredSlot(false);
    setLengthChanged(false);
    setGoOn(null);
    payment.clearPayErr();
    setChangeOpen(false);
    if (match) track('plan_selected', { item_kind: itemKindOf(match) }, { psychologistId: next.id, value: Number(match.price) || 0 });
    if (!free) {
      // With someone from Everyone: another time, then on with the plan that matches.
      planKept.current = Boolean(match);
      setSlot(null);
      setStep(1);
      showToast(`Changed to ${first}. Pick a time`, { icon: 'check' });
      return '';
    }
    if (!match) {
      setStep(2);
      showToast(`Changed to ${first}. Choose a plan`, { icon: 'check' });
      return '';
    }
    showToast(`Changed to ${first}. Same time, same plan`, { icon: 'check' });
    return '';
  };
  // The time the open list is about; null once it is closed.
  const changeNow = useRef(null);
  useEffect(() => { changeNow.current = changing ? slot : null; }, [changing, slot]);

  /* A time picked before another kind is kept when a session of that length starts then too
     (the check above); a plan is priced for its own kind. */
  const takeKind = (nextKind) => {
    if (!kind && slot) setVerifyRestoredSlot(true);
    if (nextKind !== kind) setKind(nextKind);
    if (!plan || planFitsKind(plan, nextKind)) return true;
    setPlan(null);
    return false;
  };
  const chooseKind = (k) => {
    if (moving) return;
    if (isPsychiatryKind(k) && isPsychiatryKind(kind)) { setEditing(null); return; } // the plan sets the length
    const planStands = takeKind(k);
    if (editing === 'type') { setEditing(planStands ? null : 'plan'); return; }
    afterOutline(() => setStep(1));
  };
  const pickPlan = (p) => {
    if (moving) return;
    setPlan(p);
    setKind(readType(p).kind); // a psychiatrist's 15 and 30 minutes are both offered
    track('plan_selected', { item_kind: itemKindOf(p) }, { psychologistId: therapist?.id, value: Number(p.price) || 0 });
    afterOutline(() => { if (editing === 'plan') setEditing(null); else setGoOn('picked'); });
  };
  /* "Book another session" from the same package: without the time this one had. */
  const bookAnother = () => {
    if (linkedSlot.current) window.location.assign(`${window.location.pathname}?package=${encodeURIComponent(packageParam)}`);
    else window.location.reload();
  };
  /* A plan or a pack already bought (story 8.2): one session of it, nothing to pay. */
  const pickOwnedPlan = (row) => {
    track('plan_selected', { item_kind: itemKindOf({ fromPlan: true }) }, { psychologistId: therapist?.id, value: 0 });
    payment.startPlanMode(row, Boolean(slot));
    if (isPlanPurchase(row)) return;
    // A therapist's own pack keeps its kind and its next session's length, as ?package= does.
    setKind(heldKind(row));
    setPlan(row.session_minutes ? { ...row.package, session_minutes: nextOfPackage(row).minutes } : row.package);
  };
  /* How to meet: the switch on the time step, and Review's own row. */
  const modeDone = () => { if (editing === 'mode') setEditing(null); };
  const choosePlace = (place) => {
    setSessionPlace(place);
    setSessionMode(place === 'in_person' ? null : 'video');
  };
  const chooseCallMode = (how) => {
    setSessionPlace('online');
    setSessionMode(how);
    modeDone();
  };
  const confirmInPerson = () => { setSessionPlace('in_person'); setSessionMode(null); modeDone(); };
  const openEdit = (what) => setEditing(what);

  /* ----------------------------- analytics ------------------------------ */
  // A booking is started once, also when its therapist is changed on Review.
  const startedFor = useRef(false);
  useEffect(() => {
    if (therapist?.id && !closed && !startedFor.current) track('booking_started', { mode: packageParam ? 'package' : 'new' }, { psychologistId: therapist.id });
    if (therapist?.id) startedFor.current = true;
  }, [therapist?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Not a step that is only passed through: the one kind's, or the plans on the way to Review.
    if (!therapist?.id || closed || goOn === 'resumed' || (step === 0 && oneKind)) return;
    const ev = phoneOpen ? 'phone' : STEP_EVENT[step];
    if (ev) track('booking_step_viewed', { step: ev }, { psychologistId: therapist.id });
    if (!phoneOpen && step === 4 && plan) {
      track('checkout_started', { item_kind: itemKindOf(plan) }, { psychologistId: therapist.id, value: Number(plan.price) || 0 });
    }
  }, [step, phoneOpen, goOn === 'resumed', Boolean(therapist?.id)]); // eslint-disable-line react-hooks/exhaustive-deps

  // The time went: said once in a toast, and struck through in its day (10901:8190).
  useEffect(() => {
    if (!slotNotice) return;
    trackPopup('slot_unavailable', 'shown');
    const what = lostSlot ? timeLabel(lostSlot.startsAt, tz) : 'That time';
    showToast(`${what} ${slotNotice === 'taken' ? 'was just booked' : 'has passed'}. Pick another`, { icon: 'info-circle' });
  }, [slotNotice]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    slug, router, leave, user, authLoading, isAuthenticated, logout, signedIn,
    zoneId, tz, todayKey, chooseZone, zoneOpen, setZoneOpen,
    step, setStep, therapist, closed, bookAnother, packages, packagesRead, loadErr, tax, name,
    kind, minutes, typeChoices, chooseKind, isPsychiatrist,
    month, setMonth, openDays, daysBusy: daysBusy || daysStale, daysErr, day, dayBusy, showDay,
    slot, slotUnchecked, readTimesAgain: () => setLiveTick((n) => n + 1),
    stripDays, timesBusy, soonErr, retrySoon: () => setSoonReload((n) => n + 1), freeOn, fullyBooked,
    chooseSlot, continueWithSlot, moving, takenSlot: slotNotice === 'taken' ? lostSlot : null,
    plan, pickPlan, singles, bundles, singleOf, unit, planOffers, pickOwnedPlan,
    canMeetInPerson, sessionPlace, sessionMode, choosePlace, chooseCallMode, confirmInPerson,
    about, setAbout, nonClientSignedIn, aboutReady,
    editing, setEditing, editShown, openEdit, couponOpen, setCouponOpen,
    resuming: goOn === 'resumed', needsPhone, phoneOpen, closePhone: () => setPhoneOpen(false), verified, accountPhone, phoneDone,
    authOpen, setAuthOpen, authFor, packageParam,
    leaveAsk, stayHere, leaveTo, back,
    canChangeTherapist, changing, openChange: () => { if (!paying) setChangeOpen(true); }, closeChange: () => setChangeOpen(false), changeTherapist, slotKind,
    ...payment,
    bookedSettled: bookedMove.settled, bookedLeaving: bookedMove.leaving, bookedTransition: bookedMove.transition,
  };
}

export default useBookingFlow;
