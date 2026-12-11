'use client';

/**
 * The error screens (story 13.3, requirement 7; AD-21). Shown only when a page throws:
 * each route group's `error.js` and `global-error.js` render one of these.
 *
 * - Site (public and client account): the Error state from EXPERIENCE.md
 *   (#state-patterns): the sentence, **Try again** and **Chat with us**.
 * - Staff (staff and therapist dashboards): the sentence and **Try again** only;
 *   Chat with us is client help.
 *
 * Try again re-runs the segment without a reload: Next 16.5's `retry()` (re-fetch and
 * re-render), or `reset()` where only that is given. Each screen reports the error
 * once through lib/observability.
 */
import { useEffect, useRef } from 'react';
import { captureException } from '@/lib/observability';
import { SUPPORT_WHATSAPP } from '@/lib/contact';

export const SITE_ERROR_TEXT = "We couldn't load this. Try again, or chat with us.";
export const STAFF_ERROR_TEXT = "We couldn't load this. Try again.";

// Koott care on WhatsApp, the number every client screen's help link uses.
const CARE_WHATSAPP = SUPPORT_WHATSAPP; // lib/contact
export const CHAT_URL = `https://wa.me/${CARE_WHATSAPP}?text=${encodeURIComponent("Hi Koott, a page didn't load for me.")}`;

function useReportOnce(error) {
  const reported = useRef(null);
  useEffect(() => {
    if (reported.current === error) return;
    reported.current = error;
    captureException(error);
  }, [error]);
}

const runAgain = (retry, reset) => () => {
  if (typeof retry === 'function') retry();
  else if (typeof reset === 'function') reset();
};

const BUTTON =
  'inline-flex min-h-12 items-center justify-center rounded-full px-6 text-base font-semibold transition-colors';

export function SiteErrorScreen({ error, retry, reset }) {
  useReportOnce(error);
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-6 px-4 py-24 text-center">
      <p role="alert" className="text-lg text-gray-900">{SITE_ERROR_TEXT}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={runAgain(retry, reset)}
          className={`${BUTTON} bg-purple-600 text-white hover:bg-purple-800`}
        >
          Try again
        </button>
        <a
          href={CHAT_URL}
          target="_blank"
          rel="noreferrer"
          className={`${BUTTON} border border-purple-600 text-purple-600 hover:bg-purple-50`}
        >
          Chat with us
        </a>
      </div>
    </div>
  );
}

export function StaffErrorScreen({ error, retry, reset }) {
  useReportOnce(error);
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <p role="alert" className="text-base text-gray-700">{STAFF_ERROR_TEXT}</p>
      <button
        type="button"
        onClick={runAgain(retry, reset)}
        className="inline-flex min-h-10 items-center justify-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-900 hover:bg-gray-50"
      >
        Try again
      </button>
    </div>
  );
}
