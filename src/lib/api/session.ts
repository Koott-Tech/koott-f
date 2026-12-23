/**
 * How the session travels: the only module that knows (AD-12, stories 1.2, 10.2).
 *
 * koott-b sets the session at every login as an httpOnly cookie, `koott_session`
 * (HttpOnly; SameSite=Lax; Path=/; Secure in production; Domain from koott-b's
 * SESSION_COOKIE_DOMAIN). Script on the page can't read it, and koott-f never sees a
 * token: every call through lib/api sends `credentials: 'include'` and no
 * Authorization header (`requestCredentials`), and `POST /api/auth/logout` ends it
 * on the server (lib/api/auth `endServerSession`).
 *
 * What the browser keeps is the signed-in user's profile (id, email, role, name),
 * for display only: in localStorage with "Remember me" (30 days, as before) or in
 * sessionStorage (this tab). It is not secret; the server is the gate, and
 * AuthContext refreshes it from `GET /api/auth/profile` on load (a 401 there means
 * the cookie has ended, and the profile is forgotten).
 *
 * The keys older builds kept the token under (`authToken`, `accessToken`, `token`)
 * are removed the first time this module runs in a browser, and on every read.
 * Old tokens are not turned into cookies: everyone signs in once more after the
 * deploy (story 10.2).
 *
 * On the Next server, the staff page check (src/proxy.js, story 10.3) reads the cookie
 * off the request (`requestSession`) and sends only it on to koott-b's
 * `GET /api/auth/profile` (`forwardSession`, lib/api/staffSession), which answers the
 * account's role. The page's own storage is never asked who someone is there.
 */

const USER_KEY = 'userData';
const REMEMBER_UNTIL_KEY = 'authRememberUntil';
/** Keys older builds wrote a token (or a second copy of the user) under. */
const LEGACY_KEYS = ['authToken', 'accessToken', 'token', 'user'] as const;
/** Where a sign-out message waits for the login sheet (lib/clientJourney AUTH_ERROR_KEY). */
const AUTH_ERROR_KEY = 'auth_error';

/**
 * What a signed-in person keeps in the browser that must not outlive the login
 * (story 11.1, SF-17): the finance receipts page's salary-certificate and payout
 * drafts and its remembered recipients. They live in sessionStorage (this tab), and
 * clearAuthData removes them from both stores (logout, a sign-in as someone else),
 * with any copy an older build left in localStorage.
 */
export const PER_LOGIN_KEYS = {
  salaryCertificateDraft: 'koott_salary_certificate_draft',
  payoutReceiptDraft: 'koott_payout_receipt_draft',
  receiptRecipients: 'koott_receipt_saved_recipients',
} as const;

/** The session cookie koott-b sets (httpOnly: the browser's code never reads it). */
export const SESSION_COOKIE = 'koott_session';

/**
 * Its name in this environment (story 8.1). A cookie for koott.in goes to every name under it,
 * so staging gives its own another name: SESSION_COOKIE_NAME, the same in both apps, read by
 * the server when it runs. Not set: koott_session.
 */
const sessionCookieName = (): string => (process.env.SESSION_COOKIE_NAME || '').trim() || SESSION_COOKIE;

export const REMEMBER_ME_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface StoredSession {
  user: Record<string, any>;
  remember: boolean;
}

const safeParse = (value: string | null | undefined): any => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const storageOf = (kind: 'localStorage' | 'sessionStorage'): Storage | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window[kind] ?? null;
  } catch {
    return null; // storage blocked
  }
};

const getLocalStorage = (): Storage | null => storageOf('localStorage');
const getSessionStorage = (): Storage | null => storageOf('sessionStorage');

/** Drop every key an older build kept a token under (both stores). */
export const removeLegacyTokens = (): void => {
  for (const storage of [getLocalStorage(), getSessionStorage()]) {
    if (!storage) continue;
    for (const key of LEGACY_KEYS) storage.removeItem(key);
  }
};

const clearLocal = () => {
  const storage = getLocalStorage();
  if (!storage) return;
  storage.removeItem(USER_KEY);
  storage.removeItem(REMEMBER_UNTIL_KEY);
};

const clearSession = () => {
  const storage = getSessionStorage();
  if (!storage) return;
  storage.removeItem(USER_KEY);
};

/** Drop the per-login keys (PER_LOGIN_KEYS) from both stores. */
export const forgetPerLoginData = (): void => {
  for (const storage of [getLocalStorage(), getSessionStorage()]) {
    if (!storage) continue;
    for (const key of Object.values(PER_LOGIN_KEYS)) storage.removeItem(key);
  }
};

const forgetUser = () => {
  clearLocal();
  clearSession();
  removeLegacyTokens();
};

/** Forget the signed-in user in this browser, and what their login left (the cookie is koott-b's to clear). */
export const clearAuthData = (): void => {
  if (typeof window === 'undefined') return;
  forgetUser();
  forgetPerLoginData();
};

/**
 * Keep the signed-in user's profile for display: localStorage with "Remember me", else this tab.
 * A different person than the one stored loses the last login's per-login data; the
 * same person (a profile refresh) keeps it.
 */
export const storeAuthData = ({ user, remember }: { user: any; remember?: boolean }): void => {
  if (typeof window === 'undefined') return;
  const previousId = storedUser()?.id;
  const samePerson = previousId != null && user?.id != null && String(previousId) === String(user.id);
  forgetUser();
  if (!samePerson) forgetPerLoginData();
  const serializedUser = JSON.stringify(user ?? {});
  if (remember) {
    const local = getLocalStorage();
    if (!local) return;
    local.setItem(USER_KEY, serializedUser);
    local.setItem(REMEMBER_UNTIL_KEY, String(Date.now() + REMEMBER_ME_DURATION_MS));
  } else {
    getSessionStorage()?.setItem(USER_KEY, serializedUser);
  }
};

/** The stored profile and where it was kept, or null when nobody is signed in here. */
export const loadAuthData = (): StoredSession | null => {
  if (typeof window === 'undefined') return null;
  removeLegacyTokens();
  const local = getLocalStorage();
  const session = getSessionStorage();

  const rememberUntilRaw = local?.getItem(REMEMBER_UNTIL_KEY);
  if (rememberUntilRaw) {
    const rememberUntil = Number(rememberUntilRaw);
    const rememberedUser = safeParse(local?.getItem(USER_KEY));
    if (!Number.isFinite(rememberUntil) || Date.now() > rememberUntil || !rememberedUser) {
      clearLocal();
    } else {
      return { user: rememberedUser, remember: true };
    }
  }

  const sessionUser = safeParse(session?.getItem(USER_KEY));
  if (sessionUser) return { user: sessionUser, remember: false };
  return null;
};

/** The stored profile, or null. */
export const storedUser = (): Record<string, any> | null => loadAuthData()?.user ?? null;

/** Whether someone is signed in in this browser (a stored profile; the server decides the rest). */
export const hasSession = (): boolean => Boolean(storedUser());

/**
 * The `credentials` every call through lib/api sends: the browser attaches the
 * session cookie (cross-origin too, to an origin koott-b's CORS lists). On the Next
 * server there is no visitor's cookie to send, so nothing is set there.
 */
export const requestCredentials = (): RequestCredentials | undefined =>
  (typeof window === 'undefined' ? undefined : 'include');

// ---- on the Next server (src/proxy.js, story 10.3) ----------------------------

/** What NextRequest.cookies offers (and any cookie jar shaped like it). */
interface CookieJar {
  get(name: string): { value?: string } | undefined;
}

/** The session a request to the Next server carries (its session cookie), or null. */
export const requestSession = (cookies: CookieJar | null | undefined): string | null => {
  const value = cookies?.get(sessionCookieName())?.value;
  return value ? value : null;
};

/**
 * The headers that carry that session on to koott-b from the Next server: the one
 * cookie, nothing else of the visitor's (no other cookie, no Authorization).
 */
export const forwardSession = (value: string): Record<string, string> => ({ Cookie: `${sessionCookieName()}=${value}` });

// ---- the session ended ------------------------------------------------------

/**
 * A signed-in call came back 401 / 403: forget the session, leave a message for
 * the login sheet and go home (what lib/backendApi did).
 */
export const endSession = (message: string): void => {
  if (typeof window === 'undefined') return;
  clearAuthData();
  localStorage.setItem(AUTH_ERROR_KEY, message);
  // A full load on purpose: every screen's state (and the dead session) is dropped.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = '/';
};

// First load after this change: the old token keys go at once, before any screen reads storage.
removeLegacyTokens();
