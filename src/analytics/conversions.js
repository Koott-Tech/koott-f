/**
 * One paid booking, one conversion (story 6.1): tells Google Ads and Google Analytics
 * that a payment koott-b has verified went through, once per payment.
 *
 *   reportPayment(orderId)   from '@/analytics', wherever a checkout ends
 *
 * What is paid, and how much, is koott-b's answer (GET /payment/booking-status), never
 * the page address or the checkout's own state. Google gets the amount, the currency
 * and the payment's own id, so it can drop a repeat; never the order id, which opens
 * the session's time and Meet link to whoever holds it. Meta's Purchase is not sent
 * from here at all: koott-b sends the only copy.
 *
 * It runs beside the page: nothing waits for it and every error in it is swallowed.
 *
 * Kept in the browser (localStorage `koott_conversions`, 90 days), per order and
 * platform: 'sent' once Google's tag has finished with the event, 'declined' when the
 * visitor had not said yes to advertising. Accepting later does not send an old payment.
 */

import { checkoutApi } from '@/lib/api/client';
import { getConsent, placeKnown } from './consent';
import { visitGeo } from './identity';
import { googleConversion, googlePlatformsOn } from './google';

const KEY = 'koott_conversions';
const KEEP_MS = 90 * 24 * 3600 * 1000;
/** Waits before asking koott-b again: at most 5 more times, over about a minute. */
const RETRY_MS = [3000, 5000, 10000, 15000, 25000];
/** How long a second tab is kept waiting for Google's tag to finish with the event. */
const FINISH_MS = 10000;

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** The saved orders, without those past their 90 days. */
function readAll() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    return Object.fromEntries(Object.entries(all || {}).filter(([, r]) => r && Date.now() - r.at < KEEP_MS));
  } catch (_) {
    return {}; // blocked or unreadable: the platforms drop a repeated id
  }
}
function save(orderId, platformNames, state) {
  try {
    const all = readAll();
    const names = Object.fromEntries(platformNames.map((name) => [name, state]));
    all[orderId] = { at: Date.now(), ...all[orderId], ...names };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch (_) { /* storage blocked */ }
}
/** The platforms this order still has to be told to. */
const openFor = (orderId) => {
  const done = readAll()[orderId] || {};
  return googlePlatformsOn().filter((name) => !done[name]);
};

/** Paid longer ago than a checkout can take: an old link, opened again perhaps on another device. */
const OLD_MS = 24 * 60 * 60 * 1000;
const isOld = (payment) => Date.now() - Date.parse(payment.paidAt) > OLD_MS; // without a time: not old

/** koott-b's payment as Google may have it, or null when a part of it is not usable. */
function conversionOf(payment) {
  const value = Number(payment.amount);
  const currency = String(payment.currency || 'INR').toUpperCase(); // every koott-b order is in INR
  const transactionId = String(payment.id || '');
  if (!Number.isFinite(value) || value <= 0) return null;
  if (!/^[A-Z]{3}$/.test(currency) || !/^[\w-]{1,64}$/.test(transactionId)) return null;
  return { value, currency, transactionId };
}

/**
 * The verified payment for an order, or null. Paid means `payment.status` is success and
 * the booking stands: COMPLETED, or PAYMENT_SUCCESS on two reads in a row (plans and
 * assessments stay there; for a session it can come just before the refund of a slot
 * someone else took). Neither field is enough alone: a refunded session can still answer
 * COMPLETED, and a taken slot whose refund failed keeps a successful payment.
 */
async function verifiedPayment(orderId) {
  let seenPaid = false;
  for (let i = 0; i <= RETRY_MS.length; i += 1) {
    if (i > 0) await wait(RETRY_MS[i - 1]);
    const answer = await checkoutApi.paymentState(orderId).catch(() => null);
    const { status, payment } = (answer?.success && answer.data) || {};
    const paid = payment?.status === 'success';
    if (paid && !isOld(payment) && (status === 'COMPLETED' || (status === 'PAYMENT_SUCCESS' && seenPaid))) return payment;
    if (status === 'SLOT_TAKEN' || payment?.status === 'refunded' || (paid && isOld(payment))) return null; // final
    seenPaid = paid && status === 'PAYMENT_SUCCESS';
  }
  return null;
}

/** Returns whether anything was handed to Google's tag. */
async function send(orderId, isAllowed) {
  if (!openFor(orderId).length) return false;
  const payment = await verifiedPayment(orderId);
  const conversion = payment && conversionOf(payment);
  if (!conversion || !isAllowed()) return false;

  // Read again: the yes may have been taken back while koott-b was asked.
  const consent = getConsent();
  if (!consent?.advertising) { save(orderId, openFor(orderId), 'declined'); return false; }
  if (!consent.analytics) save(orderId, openFor(orderId).filter((name) => name === 'analytics'), 'declined');

  let handed = false;
  const finished = openFor(orderId).map((name) => new Promise((resolve) => {
    if (googleConversion(name, conversion, () => { save(orderId, [name], 'sent'); resolve(); })) handed = true;
    else resolve();
  }));
  await Promise.race([Promise.all(finished), wait(FINISH_MS)]);
  return handed;
}

/** Orders this page is asking about or has handed to Google: never handed over twice. */
const taken = new Set();

/**
 * @param {string} orderId the Razorpay order the checkout ended with
 * @param {() => boolean} isAllowed false while a staff account is signed in
 */
export async function countPayment(orderId, isAllowed) {
  try {
    if (!orderId || taken.has(orderId) || !isAllowed() || !openFor(orderId).length) return;
    if (!getConsent()) { visitGeo(); await placeKnown(); } // in India nobody is asked (consent.js)
    if (taken.has(orderId) || !isAllowed()) return;
    if (!getConsent()?.advertising) { save(orderId, openFor(orderId), 'declined'); return; }
    taken.add(orderId);
    // Two tabs on one order take turns; the second then finds it done.
    const run = () => send(orderId, isAllowed);
    const handed = navigator.locks?.request ? await navigator.locks.request(`${KEY}:${orderId}`, run) : await run();
    if (!handed) taken.delete(orderId); // still open: a later visit may ask again
  } catch (_) { /* a conversion never disturbs the page */ }
}
