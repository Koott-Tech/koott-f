'use client';

/**
 * Booking's state and behaviour (story 3.3), moved from BookingFlow.jsx. What
 * changes is only what the ticket changes: the slot step is inline (no Immediate /
 * Schedule-for-later cards, B1), times show in a chosen zone that defaults to IST
 * (B5), Booking for runs on every booking (B4), in-person needs no call mode (B6),
 * the bill can carry GST (B2). The order, Razorpay, confirm, analytics, the draft
 * and deep links behave as before (usePayment holds the money path).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { checkoutApi, clientReads } from '@/lib/api/client';
import { useApi } from '@/lib/api/useApi';
import { planOffersFor } from '@/lib/planPurchases';
import { publicApi } from '@/lib/api/public';
import { clearDraft, loadDraft, nearestFreeSlot, saveDraft } from '@/lib/bookingDraft';
import { EMPTY_ABOUT, aboutProblem, aboutValid, yearFromAge } from '@/components/features/login/AboutYouForm';
import { track, trackPopup } from '@/analytics';
import { loadBookingPackages, loadBookingTherapist } from '@/lib/bookingData';
import { DEFAULT_ZONE_ID, zoneById } from '@/lib/bookingZones';
import {
  SESSION_LENGTH_LABEL, addDays, dayKey, earliestSlots, fetchSlots, fromYmd,
  isPsychiatristRecord, istToInstant, toTimeOfDay, ymd,
} from '@/lib/sessionSlots';
import { lengthLabel, sessionLength } from '@/lib/sessionLengths';
import { whatsappUrl } from '@/lib/contact';
import { bookingRefusal, isBookable } from '@/lib/notBookable';
import { goBack, therapistProfileHref } from '@/lib/clientJourney';
import {
  VERIFIED_FOR_MS, VERIFIED_KEY, clearBookingHandoff, readBookingHandoff,
} from './BookingGate';
import {
  EMPTY_SOMEONE, PSYCHIATRY_TYPES, STEP_EVENT, THERAPY_TYPES, TYPE_LABEL, itemKindOf, readType,
  someoneProblem, usablePhone,
} from './constants';
import { usePayment } from './usePayment';
import { useBookedMoveOn } from './states/useBookedMoveOn';

const monthOf = (key) => { const d = fromYmd(key); return new Date(d.getFullYear(), d.getMonth(), 1); };
const sameStart = (a, b) => new Date(a.startsAt).getTime() === new Date(b.startsAt).getTime();
const without = (map, lostAt) => Object.fromEntries(
  Object.entries(map).map(([k, list]) => [k, list.filter((s) => new Date(s.startsAt).getTime() !== lostAt)]),
);

/**
 * `own`: a client's own therapist, read on the server with their cookie (story 2.4: hidden
 * from the public list, so not looked for there), and `ownPackage`, the ?package= of that page.
 */
export function useBookingFlow(slug, { own = null, ownPackage = null } = {}) {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, login, logout } = useAuth();
  const signedIn = Boolean(user);

  /* The zone the times are shown in: IST for everyone until they choose (B5). */
  const [zoneId, setZoneId] = useState(DEFAULT_ZONE_ID);
  const tz = zoneById(zoneId).tz;
  const todayKey = dayKey(new Date().toISOString(), tz);

  const [step, setStep] = useState(0);
  // Arrived on the date step from the profile's Book bar (?type=&step=date, D3.3): the
  // visitor never saw type or plan, so Back from the slot leaves booking and Back from
  // the plan (asked after the time) returns to the slot (story 3.12: Back is the screen before).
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
  /* "View more dates" (Figma 7858:85753) opens the month; a date picked there
     collapses the strip to that one card with a ✕ (10305:8206). */
  const [monthOpen, setMonthOpen] = useState(false);
  const [picked, setPicked] = useState(false);
  const [mode, setMode] = useState('packages');
  const [plan, setPlan] = useState(null);
  const [pendingPlanId, setPendingPlanId] = useState(null);
  const [verifyRestoredSlot, setVerifyRestoredSlot] = useState(false);
  const [lengthChanged, setLengthChanged] = useState(false); // since the slot was picked
  // Not yet known whether a session of the plan's length starts then: nothing is paid or booked with it.
  const slotUnchecked = Boolean(slot) && verifyRestoredSlot && lengthChanged;
  const [slotNotice, setSlotNotice] = useState('');
  const [lostSlot, setLostSlot] = useState(null);
  const [slotSuggestion, setSlotSuggestion] = useState(null);
  const [about, setAbout] = useState({ ...EMPTY_ABOUT, emergency: '' });
  /* Booking for (B4): Myself, or someone else with three structured fields. */
  const [who, setWho] = useState('myself');
  const [someone, setSomeone] = useState(EMPTY_SOMEONE);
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
  const [welcome, setWelcome] = useState(null);
  const [aboutBusy, setAboutBusy] = useState(false);
  const [aboutErr, setAboutErr] = useState('');
  const [authFor, setAuthFor] = useState('pay');
  const [modeOpen, setModeOpen] = useState(false);
  const [sessionPlace, setSessionPlace] = useState(null);
  const [sessionMode, setSessionMode] = useState(null);

  // A signed-in client whose account already has a number is never asked for it.
  const isClient = user?.role === 'client';
  const accountPhone = usablePhone(user?.profile?.phone_number || user?.phone_number);
  const needsPhone = !verified && !(isAuthenticated() && isClient && accountPhone);
  // Staff, therapists and admins can't book: Booking for says so.
  const nonClientSignedIn = isAuthenticated() && Boolean(user?.role) && !isClient;
  const emailLocked = isAuthenticated() && isClient && Boolean(user?.email);
  // Booking for asks for the email only when koott-b would refuse the order without it (Q11).
  const askEmail = !(isAuthenticated() && isClient && Boolean(user?.email));

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(VERIFIED_KEY) || 'null');
      if (saved?.token && Date.now() - saved.at < VERIFIED_FOR_MS) setVerified({ phone: saved.phone, token: saved.token });
    } catch (_) { /* private mode */ }
  }, []);

  const [handoff] = useState(() => (typeof window === 'undefined' ? null : readBookingHandoff(slug)));
  useEffect(() => {
    if (!handoff) return;
    clearBookingHandoff();
    if (handoff.welcome) setWelcome(handoff.welcome);
  }, [handoff]);

  const phoneDone = (r) => {
    if (r.auth?.user) login(r.auth.user, { remember: true, method: 'phone' });
    if (r.found && r.auth?.user) setWelcome({ name: r.name, phone: r.phone });
    if (r.about) setAbout((a) => ({ ...a, ...r.about }));
    const v = { phone: r.phone, token: r.token };
    setVerified(v);
    try { sessionStorage.setItem(VERIFIED_KEY, JSON.stringify({ ...v, at: Date.now() })); } catch (_) { /* private mode */ }
  };
  const forgetVerified = () => {
    setVerified(null);
    try { sessionStorage.removeItem(VERIFIED_KEY); } catch (_) { /* private mode */ }
  };

  // Signed in: Booking for's Myself fields are filled from the account.
  useEffect(() => {
    if (!user || user.role !== 'client') return;
    const p = user.profile || {};
    const fullName = [p.first_name, p.last_name].filter((s) => s && s !== 'Pending').join(' ').trim() || user.name || '';
    setAbout((a) => ({
      ...a,
      name: a.name || fullName,
      email: a.email || user.email || '',
      year: a.year || (p.year_of_birth ? String(p.year_of_birth) : yearFromAge(p.age)),
      gender: a.gender || p.gender || '',
      emergency: a.emergency || p.emergency_contact || '',
    }));
  }, [user]);

  // Booking for → review. A visitor without an account gets one from these details and
  // the verified number (as "About yourself" did); signed-in clients move on.
  const continueAbout = async () => {
    const problem = aboutProblem(about) || (who === 'someone' ? someoneProblem(someone) : '');
    if (problem) { setAboutErr(problem); return; }
    if (isAuthenticated()) { track('details_completed', {}, { psychologistId: therapist?.id }); setStep(4); return; }
    if (!verified?.token) { forgetVerified(); return; }
    setAboutBusy(true); setAboutErr('');
    try {
      const res = await checkoutApi.phone('create-account', {
        phoneToken: verified.token,
        name: about.name.trim(),
        email: about.email.trim(),
        yearOfBirth: Number(about.year),
        gender: about.gender || undefined,
        emergency: about.emergency,
        psychologistId: therapist?.id,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        if (json.code === 'PHONE_NOT_VERIFIED') forgetVerified();
        throw new Error(json.code === 'EMAIL_EXISTS'
          ? 'That email already has a Koott account. Please use another address.'
          : (json.message || 'We could not save your details. Please try again.'));
      }
      const auth = json.data?.auth;
      if (auth?.user) login(auth.user, { remember: true, method: 'phone' });
      track('details_completed', {}, { psychologistId: therapist?.id });
      setStep(4);
    } catch (e) {
      setAboutErr(e.message);
      track('booking_step_error', { step: 'about', code: /already exists/i.test(e.message || '') ? 'email_exists' : 'save_failed' });
    } finally {
      setAboutBusy(false);
    }
  };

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
      // step they left — Booking for at most, since personal details are never stored.
      const draft = loadDraft();
      if (!draft || draft.slug !== slug) return;
      const draftTz = zoneById(draft.zone).tz;
      if (draft.zone) setZoneId(zoneById(draft.zone).id);
      if (draft.bookingFor === 'someone') setWho('someone');
      if (draft.kind && SESSION_LENGTH_LABEL[draft.kind]) setKind(draft.kind);
      let resumeAt = Math.min(draft.step || 0, 3);
      if (draft.slot?.startsAt) {
        const key = dayKey(draft.slot.startsAt, draftTz);
        setSlot(draft.slot);
        setDay(key);
        setMonth(monthOf(key));
        setVerifyRestoredSlot(true);
      } else if (draft.slotPassed) {
        setSlotNotice('passed'); setLostSlot(draft.previousSlot || null);
      }
      if (draft.planId) setPendingPlanId(draft.planId);
      if (!draft.planId) resumeAt = resumeAt === 0 ? 0 : 2;
      else if (!draft.slot?.startsAt) resumeAt = 1;
      setStep(resumeAt);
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
    setStep(planFromUrl ? 3 : (type && SESSION_LENGTH_LABEL[type] ? 2 : 0));
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const found = own || await loadBookingTherapist(slug);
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
  }, [slug, own]);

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
      .then((map) => { if (!off) { setOpenDays(map); setDaysKind(`${slotKind}|${tz}`); } })
      .catch(() => { if (!off) { setOpenDays({}); setDaysKind(`${slotKind}|${tz}`); setDaysErr(true); } })
      .finally(() => { if (!off) setDaysBusy(false); });
    return () => { off = true; };
  }, [therapist, month, kind, slotKind, tz, noTimes]);

  // The strip: today and the 13 days after it, in the zone.
  useEffect(() => {
    if (!therapist || !kind || noTimes) return undefined;
    let off = false;
    setSoonBusy(true);
    setSoonErr(false);
    fetchSlots(therapist.id, todayKey, addDays(todayKey, 13), slotKind, tz)
      .then((map) => { if (!off) { setSoonMap(map); setSoonKind(`${slotKind}|${tz}`); } })
      .catch(() => { if (!off) { setSoonMap({}); setSoonKind(`${slotKind}|${tz}`); setSoonErr(true); } })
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

  const payment = usePayment({
    therapist, name: therapist ? (therapist.name || `${therapist.first_name || ''} ${therapist.last_name || ''}`.trim()) : '',
    unitPrice: (packages.find((x) => readType(x).kind === kind && readType(x).sessions === 1)?.price) || therapist?.individual_session_price || therapist?.price || 0,
    slot, plan, kind, about, verified, accountPhone, sessionMode, sessionPlace, who, someone,
    packageParam, authLoading, signedIn, isAuthenticated, user, setKind, setPlan, setStep, setAuthFor, setAuthOpen,
    slotUnchecked, forgetVerified, step, closed: Boolean(closed), onRefused: setRefused, linkedSlot, onSlotTaken: (s) => {
      const lostAt = new Date(s.startsAt).getTime();
      setOpenDays((prev) => without(prev, lostAt));
      setSoonMap((prev) => without(prev, lostAt));
      setLostSlot(s); setSlot(null); setSlotSuggestion(null); setStep(1); setSlotNotice('taken');
    },
  });
  const { paying, confirming, booked, pkgMode, paidDone } = payment;

  /* Booked plays in two beats (sparkle, then the check), then moves on to the new
     session's page by itself (story 4.2, the shared useBookedMoveOn; 4.4 owns the motion). */
  const bookedMove = useBookedMoveOn({ booked: paidDone, sessionId: paidDone?.sessionId, router });

  // The re-reads run on the tick alone, so an answer asked for before the plan, the zone or
  // the month was changed can still come: it is another list's, and dropped.
  const daysFor = `${slotKind}|${tz}|${ymd(month)}`;
  const soonFor = `${slotKind}|${tz}|${todayKey}`;
  const wanted = useRef({});
  useEffect(() => { wanted.current = { daysFor, soonFor }; }, [daysFor, soonFor]);
  useEffect(() => {
    if (!therapist || !kind || noTimes || !liveTick || daysBusy || paying || confirming || booked) return undefined;
    let off = false;
    const from = ymd(new Date(month.getFullYear(), month.getMonth(), 1));
    const to = ymd(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    fetchSlots(therapist.id, from, to, slotKind, tz)
      .then((map) => { if (!off && wanted.current.daysFor === daysFor) { setOpenDays(map); setDaysKind(`${slotKind}|${tz}`); setDaysErr(false); setLiveChecked((n) => n + 1); } })
      .catch(() => { /* keep what is shown; the next tick tries again */ });
    return () => { off = true; };
  }, [liveTick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!therapist || !kind || noTimes || !liveTick || soonBusy || paying || confirming || booked) return undefined;
    let off = false;
    fetchSlots(therapist.id, todayKey, addDays(todayKey, 13), slotKind, tz)
      .then((map) => { if (!off && wanted.current.soonFor === soonFor) { setSoonMap(map); setSoonKind(`${slotKind}|${tz}`); setSoonErr(false); } })
      .catch(() => { /* keep what is shown; the next tick tries again */ });
    return () => { off = true; };
  }, [liveTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // The picked time was taken by someone else after a re-read: back to the slot step with
  // the "just booked" notice. Only judged when the loaded month holds that day, and not one
  // that still waits to be checked for the plan's length (below).
  useEffect(() => {
    if (!liveChecked || !slot || slotUnchecked || !day || step < 2 || paying || confirming || booked || slotNotice) return;
    const local = fromYmd(day);
    if (local.getFullYear() !== month.getFullYear() || local.getMonth() !== month.getMonth()) return;
    if (!(openDays[day] || []).some((s) => sameStart(s, slot))) {
      setLostSlot(slot); setSlot(null); setSlotSuggestion(null); setStep(1); setSlotNotice('taken');
    }
  }, [liveChecked]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------------------- derived --------------------------------- */

  const name = therapist
    ? (therapist.name || `${therapist.first_name || ''} ${therapist.last_name || ''}`.trim())
    : '';
  const fetchedFor = `${slotKind}|${tz}`;
  const daysStale = daysKind !== fetchedFor;
  const soonStale = soonKind !== fetchedFor;
  const freeOn = (key) => (!soonStale && soonMap[key]) || (!daysStale && openDays[key]) || [];
  const stripBusy = soonBusy || soonStale;
  const stripDays = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(todayKey, i)), [todayKey]);
  const collapsed = Boolean(day) && (picked || !stripDays.includes(day));

  const isPsychiatrist = isPsychiatristRecord(therapist);
  const typeChoices = isPsychiatrist ? PSYCHIATRY_TYPES : THERAPY_TYPES;

  useEffect(() => {
    if (!therapist || !kind) return;
    if (isPsychiatrist !== kind.startsWith('psychiatry_')) { setKind(null); setSlot(null); setDay(null); }
  }, [therapist, isPsychiatrist, kind]);

  const forThisType = useMemo(() => packages.filter((p) => readType(p).kind === kind), [packages, kind]);
  const singles = forThisType.filter((p) => readType(p).sessions === 1);
  const bundles = forThisType.filter((p) => readType(p).sessions > 1);
  const unit = singles[0]?.price || therapist?.individual_session_price || therapist?.price || 0;
  const effectiveMode = mode === 'packages' && !bundles.length ? 'single'
    : mode === 'single' && !singles.length ? 'packages' : mode;
  const shown = effectiveMode === 'single' ? singles : bundles;

  /* Story 8.2: a signed-in client's plans bought on Pricing, offered on the plan step
     ("<plan name> · <n> left") only where koott-b would take them: an individual
     session with a therapist the plan covers (unbound and the type bought, or bound to
     this therapist), not ended, sessions left. Not on the package path (?package=). */
  const ownedRead = useApi(isClient && therapist && !packageParam && !isPsychiatrist ? clientReads.packages : null);
  const ownedRows = ownedRead.data?.data?.clientPackages;
  const planOffers = useMemo(
    () => (kind === 'individual' ? planOffersFor(ownedRows, therapist) : []),
    [ownedRows, therapist, kind],
  );

  // On the slot step with no day yet: the soonest day with a free time, else today.
  useEffect(() => {
    if (day || stripBusy) return;
    const first = earliestSlots(soonMap, 1, new Date().toISOString())[0];
    const key = first ? dayKey(first.startsAt, tz) : todayKey;
    setDay(key);
    setMonth(monthOf(key));
  }, [day, stripBusy, soonMap, tz, todayKey]);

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
    if (!verifyRestoredSlot || daysBusy || daysStale) return;
    if (pendingPlanId && (packages.length || !packagesRead)) return;
    if (daysErr && slotUnchecked) return;
    setVerifyRestoredSlot(false);
    setLengthChanged(false);
    if (daysErr || !slot || !day) return;
    if (!(openDays[day] || []).some((s) => sameStart(s, slot))) {
      setSlot(null); setModeOpen(false); setStep(1);
      if (!lengthChanged) { setLostSlot(slot); setSlotNotice('taken'); }
    }
  }, [verifyRestoredSlot, lengthChanged, slotUnchecked, pendingPlanId, packages, packagesRead, daysBusy, daysErr, openDays, slot, day, daysStale]);

  useEffect(() => {
    if (!slotNotice || daysBusy || slotSuggestion) return;
    const anchor = slotNotice === 'taken' && lostSlot ? lostSlot.startsAt : new Date().toISOString();
    const lostAt = lostSlot ? new Date(lostSlot.startsAt).getTime() : null;
    const candidates = lostAt == null ? openDays : without(openDays, lostAt);
    setSlotSuggestion(nearestFreeSlot(candidates, anchor, tz));
  }, [slotNotice, daysBusy, openDays, lostSlot, slotSuggestion, tz]);

  // After a time: a package goes to review; otherwise "How would you like to talk?".
  const afterSlot = () => {
    if (pkgMode) { setStep(4); return; }
    if (!plan) { setStep(2); return; }
    setStep(1);
    setModeOpen(true);
  };
  const showDay = (key, collapse = false) => {
    setDay(key);
    setMonth(monthOf(key));
    if (collapse) { setPicked(true); setMonthOpen(false); }
  };
  const takeSuggestedSlot = () => {
    const s = slotSuggestion;
    if (!s) return;
    setSlot(s);
    showDay(dayKey(s.startsAt, tz));
    setSlotNotice('');
    setSlotSuggestion(null);
    afterSlot();
  };
  /* A time pill is the answer to the slot step (no Continue in Figma 7858:85753). */
  const chooseSlot = (x) => {
    if (!x) return;
    setSlot(x);
    // Only times of the length asked for now are offered: nothing is left to check.
    setVerifyRestoredSlot(false);
    setLengthChanged(false);
    showDay(dayKey(x.startsAt, tz));
    setSlotNotice('');
    setSlotSuggestion(null);
    track('slot_selected', {}, { psychologistId: therapist?.id });
    if (editing === 'slot') { setEditing(null); return; }
    afterSlot();
  };
  const clearPickedDay = () => { setPicked(false); setDay(null); };
  const chooseZone = (id) => {
    const next = zoneById(id);
    setZoneId(next.id);
    setZoneOpen(false);
    setPicked(false);
    if (slot) showDay(dayKey(slot.startsAt, next.tz)); else setDay(null);
  };

  useEffect(() => {
    if (!pendingPlanId || (!packages.length && (closed || !packagesRead))) return;
    const p = packages.find((x) => String(x.id) === String(pendingPlanId));
    if (p) {
      setPlan(p);
      const k = readType(p).kind;
      if (k && SESSION_LENGTH_LABEL[k]) setKind(k);
    } else setStep((s) => (s === 0 ? 0 : 2));
    setPendingPlanId(null);
  }, [pendingPlanId, packages, packagesRead, closed]);

  // The unfinished booking, in this browser only (lib/bookingDraft): choices, the zone
  // and Myself / Someone else — nothing personal.
  useEffect(() => {
    if (!therapist || closed || step < 1 || pendingPlanId || packageParam || pkgMode) return;
    const sessions = plan ? (readType(plan).sessions || 1) : 0;
    saveDraft({
      slug,
      therapistId: therapist.id,
      therapist: { name, role: therapist.designation || '', photo: therapist.cover_image_url || therapist.profile_picture_url || '' },
      kind,
      kindLabel: kind ? `${TYPE_LABEL[kind]} · ${lengthLabel(minutes)}` : '',
      slot: slot ? { date: slot.date, time: slot.time, startsAt: slot.startsAt } : null,
      planId: plan?.id || null,
      planLabel: plan ? (sessions === 1 ? 'Single session' : `${sessions} sessions`) : '',
      price: plan?.price ?? null,
      step,
      zone: zoneId,
      bookingFor: who,
    });
  }, [therapist, step, kind, slot, plan, slug, name, pendingPlanId, zoneId, who]); // eslint-disable-line react-hooks/exhaustive-deps

  const aboutReady = aboutValid(about) && !nonClientSignedIn && (who !== 'someone' || !someoneProblem(someone));

  /* "Leaving already?": a click on a link that leaves an unfinished booking asks once. */
  const [leaveAsk, setLeaveAsk] = useState(null);
  const [leaveAsked, setLeaveAsked] = useState(false);
  const inBooking = !closed && !paidDone && !booked && !authLoading && !needsPhone && !pkgMode && (step >= 1 || !!slot);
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
    if (modeOpen) { setModeOpen(false); return; }
    if (pkgMode?.chosenOnStep) { if (step <= 1) payment.leavePlanMode(); else setStep(1); return; }
    if (pkgMode) { if (step <= 1) leave(); else setStep(1); return; }
    if (needsPhone || step === 0) leave();
    else if (step === 1) { if (fromDateStep) leave(); else setStep(2); }
    else if (step === 2) setStep(fromDateStep ? 1 : 0);
    else if (step === 4) setStep(3);       // review → Booking for (every booking)
    else { setStep(1); setModeOpen(true); } // Booking for → session mode
  };

  const chooseType = (nextKind) => {
    if (kind && nextKind !== kind) { setSlot(null); setDay(null); }
    else if (!kind && slot) setVerifyRestoredSlot(true);
    setKind(nextKind);
    setPlan(null);
    setMode('packages');
    setStep(pkgMode ? 1 : 2);
  };
  const editType = (nextKind) => {
    if (nextKind !== kind) {
      setKind(nextKind);
      if (slot) setVerifyRestoredSlot(true);
      if (plan && readType(plan).kind !== nextKind) {
        setPlan(null);
        setMode('packages');
        setEditing('plan');
        return;
      }
    }
    setEditing(null);
  };
  const chooseKind = (k) => {
    if (k === 'others') {
      window.open(whatsappUrl('Hi Koott, I am looking for a kind of session that is not listed.'), '_blank', 'noopener');
      return;
    }
    if (editing === 'type') editType(k); else chooseType(k);
  };
  const pickPlan = (p) => {
    setPlan(p);
    track('plan_selected', { item_kind: itemKindOf(p) }, { psychologistId: therapist?.id, value: Number(p.price) || 0 });
    if (editing === 'plan') { setEditing(null); return; }
    if (slot) setModeOpen(true); else setStep(1);
  };
  /* "Book another session" from the same package: without the time this one had. */
  const bookAnother = () => {
    if (linkedSlot.current) window.location.assign(`${window.location.pathname}?package=${encodeURIComponent(packageParam)}`);
    else window.location.reload();
  };
  /* A plan already bought (story 8.2): booked like a package, nothing to pay. */
  const pickOwnedPlan = (row) => {
    track('plan_selected', { item_kind: itemKindOf({ fromPlan: true }) }, { psychologistId: therapist?.id, value: 0 });
    payment.startPlanMode(row, Boolean(slot));
  };
  /* Session mode (B6): online needs a call mode, which moves on; in-person needs none
     and moves on with Continue under the clinic's address. */
  const modeDone = () => {
    if (editing === 'mode') { setEditing(null); return; }
    if (modeOpen) { setModeOpen(false); setStep(3); }
  };
  const choosePlace = (place) => {
    setSessionPlace(place);
    if (place === 'in_person') setSessionMode(null);
  };
  const chooseCallMode = (how) => {
    setSessionPlace('online');
    setSessionMode(how);
    modeDone();
  };
  const confirmInPerson = () => { setSessionPlace('in_person'); setSessionMode(null); modeDone(); };
  const openEdit = (what) => setEditing(what);

  /* ----------------------------- analytics ------------------------------ */
  useEffect(() => {
    if (therapist?.id && !closed && !handoff) track('booking_started', { mode: packageParam ? 'package' : 'new' }, { psychologistId: therapist.id });
  }, [therapist?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!therapist?.id || closed) return;
    const ev = needsPhone ? 'phone' : STEP_EVENT[step];
    if (ev) track('booking_step_viewed', { step: ev }, { psychologistId: therapist.id });
    if (!needsPhone && step === 4 && plan) {
      track('checkout_started', { item_kind: itemKindOf(plan) }, { psychologistId: therapist.id, value: Number(plan.price) || 0 });
    }
  }, [step, needsPhone, therapist?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (slotNotice) trackPopup('slot_unavailable', 'shown'); }, [slotNotice]);

  return {
    slug, router, leave, user, authLoading, isAuthenticated, logout, signedIn,
    zoneId, tz, todayKey, chooseZone, zoneOpen, setZoneOpen,
    step, setStep, therapist, closed, bookAnother, packages, loadErr, tax, name,
    kind, minutes, typeChoices, chooseKind, isPsychiatrist,
    month, setMonth, openDays, daysBusy, daysErr, day, showDay, slot, slotUnchecked, readTimesAgain: () => setLiveTick((n) => n + 1),
    stripDays, stripBusy, soonErr, retrySoon: () => setSoonReload((n) => n + 1), freeOn,
    monthOpen, setMonthOpen, collapsed, clearPickedDay, chooseSlot,
    slotNotice, setSlotNotice, lostSlot, slotSuggestion, takeSuggestedSlot,
    mode: effectiveMode, setMode, plan, pickPlan, singles, bundles, shown, unit, planOffers, pickOwnedPlan,
    modeOpen, sessionPlace, sessionMode, choosePlace, chooseCallMode, confirmInPerson,
    about, setAbout, who, setWho, someone, setSomeone, askEmail, emailLocked, nonClientSignedIn,
    aboutReady, aboutBusy, aboutErr, setAboutErr, continueAbout,
    editing, setEditing, editShown, openEdit, couponOpen, setCouponOpen,
    needsPhone, verified, accountPhone, phoneDone, welcome, setWelcome,
    authOpen, setAuthOpen, authFor, handoff, packageParam,
    leaveAsk, stayHere, leaveTo, back,
    ...payment,
    bookedSettled: bookedMove.settled, bookedLeaving: bookedMove.leaving, bookedTransition: bookedMove.transition,
  };
}

export default useBookingFlow;
