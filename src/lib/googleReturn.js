/**
 * What Google sends back, ?code=…&state=… or ?error=…&state=…: to /auth/callback in a direct
 * build (story 4.1), and to /auth/google-calendar/callback, a therapist's calendar, in every
 * build. In a build with Supabase the sign-in is left alone: supabase-js reads the address.
 *
 * `googleReturnScript()` runs in <head> (app/layout.js), as lib/resetLink's does: it empties
 * the address, in the bar and in the history entry, before Next.js, analytics or anything else
 * on the page can read it, and keeps the answer in a closure. `takeGoogleReturn()` hands it
 * over once. The code and the state then go to koott-b and nowhere else: never in storage, a
 * message, an address, a log or an event.
 *
 * KNOWN LIMIT: the browser's own timing entry of the page load
 * (`performance.getEntriesByType('navigation')`) keeps the full address and cannot be changed;
 * the site's own server is asked for it too. The code works once, and only together with the
 * cookie of the browser that started and the secret koott-b kept.
 */

import { isAttemptId } from '@/lib/googleSignInChannel';
import { HIDE_FIRST_ADDRESS } from '@/lib/resetLink';

const TAKE = '__koottTakeGoogleReturn';
/** This tab's `{ attempt, path }` while the person is at Google on the full page. */
const PAGE = 'koott_google_return_page';

/** The inline <head> script. `signIn`: the sign-in's return page too, not only the calendar's. */
export function googleReturnScript(signIn = true) {
  const pages = ['/auth/google-calendar/callback', ...(signIn ? ['/auth/callback'] : [])];
  return `(function(){var t=null,take=function(){var x=t;t=null;try{delete window.${TAKE};}catch(e){}return x;},hide=${HIDE_FIRST_ADDRESS};try{if(${JSON.stringify(pages)}.indexOf(location.pathname)<0||!(location.search||location.hash))return;var q=new URLSearchParams(location.search);history.replaceState(history.state,'',location.pathname);hide();t={code:q.get('code')||'',state:q.get('state')||'',error:q.get('error')||''};window.${TAKE}=take;}catch(e){}})();`;
}

/** Google's answer, once: `{ code, state, error }` ('' for one that is missing), or null when there was none. */
export function takeGoogleReturn() {
  const take = window[TAKE];
  return typeof take === 'function' ? take() : null;
}

/**
 * The readable part of a state, `base64url(ASCII JSON { mode, attempt, … }).signature`. Anyone can
 * write one, and only koott-b can check it: use it to find the attempt, never for who someone is
 * or where to go. A return page in it is not read.
 */
export function readState(state) {
  let said = null;
  const [readable, signature, more] = String(state ?? '').split('.');
  if (readable && signature && more === undefined) {
    try {
      said = JSON.parse(atob(readable.replace(/-/g, '+').replace(/_/g, '/')));
    } catch { /* not one of ours */ }
  }
  return {
    mode: said?.mode === 'popup' ? 'popup' : 'page',
    attempt: isAttemptId(said?.attempt) ? said.attempt : null,
  };
}

/** Forget the page to come back to. */
export function forgetReturnPage() {
  try { window.sessionStorage.removeItem(PAGE); } catch { /* storage blocked */ }
}

/**
 * Keep the page to come back to, in this tab only, just before the tab goes to Google. It never
 * leaves the browser: it can be a condition or an assessment, and nothing about health goes to
 * Google (story 6.1). With storage blocked the way back is Home.
 */
export function keepReturnPage(attempt, path) {
  try { window.sessionStorage.setItem(PAGE, JSON.stringify({ attempt, path })); } catch { /* storage blocked */ }
}

/** The page kept for this attempt, or null. Whatever was kept is gone afterwards. */
export function takeReturnPage(attempt) {
  let kept = null;
  try { kept = JSON.parse(window.sessionStorage.getItem(PAGE)); } catch { /* blocked, or not ours */ }
  forgetReturnPage();
  return isAttemptId(attempt) && kept?.attempt === attempt && typeof kept.path === 'string' ? kept.path : null;
}
