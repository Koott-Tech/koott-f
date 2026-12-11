/**
 * The session token: the only module that reads or writes it (AD-12, story 1.2).
 *
 * Today it travels as it always has: the token and the user are kept in
 * localStorage ("Remember me", 30 days) or sessionStorage (this tab), under the
 * current keys and the older ones (`token`, `accessToken`, `user`), and the API
 * client sends it as `Authorization: Bearer`. Story 10.2 moves it into an
 * httpOnly cookie; only this file changes then.
 *
 * Moved unchanged from lib/authStorage.js (its log lines included), plus the
 * token-refresh hook AuthContext registers (was in lib/backendApi.js) and the
 * "your session ended" step the client runs on a 401 / 403.
 */

const TOKEN_KEY = 'authToken';
const USER_KEY = 'userData';
const LEGACY_TOKEN_KEY = 'token';
const LEGACY_USER_KEY = 'user';
const ACCESS_TOKEN_KEY = 'accessToken';
const REMEMBER_UNTIL_KEY = 'authRememberUntil';
/** Where a sign-out message waits for the login sheet (lib/clientJourney AUTH_ERROR_KEY). */
const AUTH_ERROR_KEY = 'auth_error';

export const REMEMBER_ME_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface StoredSession {
  token: string;
  user: Record<string, any>;
  remember: boolean;
}

const safeParse = (value: string | null | undefined): any => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch (error) {
    console.warn('Failed to parse stored auth data:', error);
    return null;
  }
};

const getLocalStorage = (): Storage | null => {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return null;
  }
  return window.localStorage;
};

const getSessionStorage = (): Storage | null => {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return null;
  }
  return window.sessionStorage;
};

const clearLocal = () => {
  const storage = getLocalStorage();
  if (!storage) return;
  storage.removeItem(TOKEN_KEY);
  storage.removeItem(USER_KEY);
  storage.removeItem(REMEMBER_UNTIL_KEY);
  storage.removeItem(ACCESS_TOKEN_KEY);
  storage.removeItem(LEGACY_TOKEN_KEY);
  storage.removeItem(LEGACY_USER_KEY);
};

const clearSession = () => {
  const storage = getSessionStorage();
  if (!storage) return;
  storage.removeItem(TOKEN_KEY);
  storage.removeItem(USER_KEY);
  storage.removeItem(ACCESS_TOKEN_KEY);
  storage.removeItem(LEGACY_TOKEN_KEY);
  storage.removeItem(LEGACY_USER_KEY);
};

export const clearAuthData = (): void => {
  if (typeof window === 'undefined') return;
  clearLocal();
  clearSession();
};

export const storeAuthData = ({ token, user, remember }: { token: string; user: any; remember?: boolean }): void => {
  if (typeof window === 'undefined') {
    console.warn('⚠️ storeAuthData called on server side - cannot store');
    return;
  }

  console.log('💾 Storing auth data:', {
    hasToken: !!token,
    hasUser: !!user,
    remember: !!remember,
    userId: user?.id
  });

  clearAuthData();

  const serializedUser = JSON.stringify(user ?? {});

  if (remember) {
    const local = getLocalStorage();
    if (!local) {
      console.warn('⚠️ localStorage not available - cannot store "Remember Me" data');
      return;
    }
    const expiresAt = Date.now() + REMEMBER_ME_DURATION_MS;

    // Store all token variations
    local.setItem(TOKEN_KEY, token);
    local.setItem(ACCESS_TOKEN_KEY, token);
    local.setItem(LEGACY_TOKEN_KEY, token);
    local.setItem(USER_KEY, serializedUser);
    local.setItem(LEGACY_USER_KEY, serializedUser);
    local.setItem(REMEMBER_UNTIL_KEY, String(expiresAt));

    // Verify storage
    const verifyToken = local.getItem(TOKEN_KEY);
    const verifyUser = local.getItem(USER_KEY);
    const verifyRememberUntil = local.getItem(REMEMBER_UNTIL_KEY);

    if (verifyToken === token && verifyUser === serializedUser && verifyRememberUntil) {
      console.log('✅ Auth data stored in localStorage with "Remember Me" (expires:', new Date(expiresAt).toLocaleString(), ')');
      console.log('✅ Verification: All data stored correctly');
    } else {
      console.error('❌ Failed to verify stored auth data:', {
        tokenMatch: verifyToken === token,
        userMatch: verifyUser === serializedUser,
        hasRememberUntil: !!verifyRememberUntil
      });
    }
  } else {
    const session = getSessionStorage();
    if (!session) {
      console.warn('⚠️ sessionStorage not available - cannot store session data');
      return;
    }
    session.setItem(TOKEN_KEY, token);
    session.setItem(ACCESS_TOKEN_KEY, token);
    session.setItem(LEGACY_TOKEN_KEY, token);
    session.setItem(USER_KEY, serializedUser);
    session.setItem(LEGACY_USER_KEY, serializedUser);

    // Verify storage
    const verifyToken = session.getItem(TOKEN_KEY);
    const verifyUser = session.getItem(USER_KEY);

    if (verifyToken === token && verifyUser === serializedUser) {
      console.log('✅ Auth data stored in sessionStorage (expires when tab closes)');
    } else {
      console.error('❌ Failed to verify stored session data');
    }
  }
};

export const loadAuthData = (): StoredSession | null => {
  if (typeof window === 'undefined') {
    console.log('⚠️ loadAuthData called on server side - returning null');
    return null;
  }

  const local = getLocalStorage();
  const session = getSessionStorage();

  if (!local && !session) {
    console.log('⚠️ Neither localStorage nor sessionStorage available');
    return null;
  }

  const now = Date.now();
  const rememberUntilRaw = local?.getItem(REMEMBER_UNTIL_KEY);

  // First, check for "Remember Me" data with expiration timestamp
  if (rememberUntilRaw) {
    const rememberUntil = Number(rememberUntilRaw);
    const rememberedToken =
      local?.getItem(TOKEN_KEY) ||
      local?.getItem(ACCESS_TOKEN_KEY) ||
      local?.getItem(LEGACY_TOKEN_KEY);
    const rememberedUser = safeParse(
      local?.getItem(USER_KEY) || local?.getItem(LEGACY_USER_KEY)
    );

    console.log('🔍 Checking Remember Me data:', {
      rememberUntil: rememberUntil,
      rememberUntilDate: new Date(rememberUntil).toISOString(),
      now: now,
      nowDate: new Date(now).toISOString(),
      hasToken: !!rememberedToken,
      hasUser: !!rememberedUser,
      isValid: Number.isFinite(rememberUntil) && now <= rememberUntil && rememberedToken && rememberedUser
    });

    if (!Number.isFinite(rememberUntil) || now > rememberUntil || !rememberedToken || !rememberedUser) {
      console.log('⚠️ "Remember Me" data expired or invalid - clearing');
      clearLocal();
    } else {
      const daysRemaining = Math.ceil((rememberUntil - now) / (1000 * 60 * 60 * 24));
      console.log('✅ Loaded auth data from localStorage (Remember Me active,', daysRemaining, 'days remaining)');
      return { token: rememberedToken, user: rememberedUser, remember: true };
    }
  }

  // Second, check for legacy persisted credentials without explicit remember flag
  if (local) {
    const legacyToken =
      local.getItem(TOKEN_KEY) ||
      local.getItem(ACCESS_TOKEN_KEY) ||
      local.getItem(LEGACY_TOKEN_KEY);
    const legacyUser = safeParse(
      local.getItem(USER_KEY) || local.getItem(LEGACY_USER_KEY)
    );

    if (legacyToken && legacyUser) {
      console.log('✅ Loaded auth data from localStorage (legacy format - treating as Remember Me)');
      // Set remember flag for legacy data and add expiration
      const expiresAt = Date.now() + REMEMBER_ME_DURATION_MS;
      local.setItem(REMEMBER_UNTIL_KEY, String(expiresAt));
      return { token: legacyToken, user: legacyUser, remember: true };
    }
  }

  // Third, check sessionStorage (temporary session)
  const sessionToken =
    session?.getItem(TOKEN_KEY) ||
    session?.getItem(ACCESS_TOKEN_KEY) ||
    session?.getItem(LEGACY_TOKEN_KEY);
  const sessionUser = safeParse(
    session?.getItem(USER_KEY) || session?.getItem(LEGACY_USER_KEY)
  );

  if (sessionToken && sessionUser) {
    console.log('✅ Loaded auth data from sessionStorage (session only)');
    return { token: sessionToken, user: sessionUser, remember: false };
  }

  console.log('ℹ️ No stored auth data found');
  return null;
};

export const getStoredToken = (): string | null => {
  const auth = loadAuthData();
  return auth?.token || null;
};

/**
 * The raw values two older screens read straight from localStorage (no
 * sessionStorage, no expiry check), kept so what they send does not change:
 * the token under `token` (RescheduleModal), and the token and user under the
 * current keys or the legacy ones (AuthModal's "already signed in" check).
 */
export const readLocalToken = (key: 'token' | 'any' = 'any'): string | null => {
  const local = getLocalStorage();
  if (!local) return null;
  return key === 'token' ? local.getItem(LEGACY_TOKEN_KEY) : local.getItem(TOKEN_KEY) || local.getItem(LEGACY_TOKEN_KEY);
};

export const readLocalUserJson = (): string | null => {
  const local = getLocalStorage();
  if (!local) return null;
  return local.getItem(USER_KEY) || local.getItem(LEGACY_USER_KEY);
};

/** `{ Authorization: 'Bearer …' }` for the stored token, or `{}`. */
export const authHeader = (token: string | null = getStoredToken()): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : {};

// ---- token refresh (AuthContext registers it) -------------------------------

type RefreshFn = () => Promise<string | null | undefined>;
let refreshCallback: RefreshFn | null = null;

/** AuthContext passes its refresh function; the client calls it once on a 401. */
export const setRefreshTokenCallback = (callback: RefreshFn | null): void => {
  refreshCallback = callback;
};

export const getRefreshTokenCallback = (): RefreshFn | null => refreshCallback;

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
