/**
 * What Google sends back to /auth/callback in a direct build (story 4.1):
 * ?code=…&state=…, or ?error=…&state=….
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

/** The inline <head> script. */
export function googleReturnScript() {
  return `(function(){var t=null,take=function(){var x=t;t=null;try{delete window.${TAKE};}catch(e){}return x;},hide=${HIDE_FIRST_ADDRESS};try{if(location.pathname!=='/auth/callback'||!(location.search||location.hash))return;var q=new URLSearchParams(location.search);history.replaceState(history.state,'',location.pathname);hide();t={code:q.get('code')||'',state:q.get('state')||'',error:q.get('error')||''};window.${TAKE}=take;}catch(e){}})();`;
}

/** Google's answer, once: `{ code, state, error }` ('' for one that is missing), or null when there was none. */
export function takeGoogleReturn() {
  const take = window[TAKE];
  return typeof take === 'function' ? take() : null;
}

/**
 * The readable part of a state, `base64url(ASCII JSON { mode, attempt, returnUrl, … }).signature`.
 * Anyone can write one, and only koott-b can check it: use it to find the way back, never for who
 * someone is. `returnUrl` is a full address, or null for Home; the caller checks it (lib/returnUrl).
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
    returnUrl: typeof said?.returnUrl === 'string' ? said.returnUrl : null,
  };
}
