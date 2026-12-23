"use client";
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { confirmSession, endServerSession, signOutOfSupabase } from '@/lib/api/auth';
import { clearAuthData, loadAuthData, storeAuthData } from '@/lib/api/session';
import { clearClientReads } from '@/lib/api/useApi';
import { identifyUser, resetUser, identifyVisitor } from '@/analytics';
import { setUser as setTrackedUser } from '@/lib/observability';

// Who is signed in (story 10.2, AD-12). The session itself is koott-b's httpOnly
// cookie: nothing here holds, reads or logs a token. What the provider keeps is the
// user's profile (lib/api/session), shown at once on load and then confirmed with
// GET /auth/profile (lib/api/auth confirmSession).

const AuthContext = createContext();

const trackUser = (u) => {
  // PostHog: internal id only — never email or name
  const distinctId = u?.id || u?.user_id;
  if (distinctId) identifyUser(distinctId, { role: u?.role });
  // Error tracker: the same id and role, nothing else (lib/observability).
  setTrackedUser(distinctId, u?.role);
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRemembered, setIsRemembered] = useState(false);
  // While a kept profile is being checked with koott-b (story 10.3): the staff
  // portals wait for the answer, so their menus show the role koott-b holds, never
  // one edited into storage. False with no kept profile, after a sign-in, and once
  // koott-b has answered (or could not be reached).
  const [isConfirming, setIsConfirming] = useState(false);

  // Each check, sign-in and log out takes a turn; the answer to a check that is no
  // longer the latest is dropped, so a slow one never undoes what came after it.
  const turn = useRef(0);

  /**
   * Is the cookie still good? A 401 means it ended (expired, revoked, or an older
   * build's token that never became a cookie): forget the profile quietly.
   */
  const confirmKept = useCallback((storedAuth) => {
    turn.current += 1;
    const mine = turn.current;
    setIsConfirming(true);
    return confirmSession().then((check) => {
      if (turn.current !== mine) return;
      setIsConfirming(false);
      if (check.status === 'ended') {
        clearAuthData();
        clearClientReads();
        setUser(null);
        setIsRemembered(false);
        resetUser();
        setTrackedUser(null);
      } else if (check.status === 'signed-in' && check.user
        && JSON.stringify(check.user) !== JSON.stringify(storedAuth.user)) {
        storeAuthData({ user: check.user, remember: !!storedAuth.remember });
        setUser(check.user);
      }
    });
  }, []);

  /** Ask again, after something that may have ended this sign-in (a password reset, story 5.10). */
  const recheckSession = useCallback(async () => {
    const storedAuth = loadAuthData();
    if (storedAuth?.user) await confirmKept(storedAuth);
  }, [confirmKept]);

  useEffect(() => {
    // The profile this browser kept (the old token keys are dropped on the way).
    const storedAuth = loadAuthData();
    if (!storedAuth?.user) {
      setIsLoading(false);
      return undefined;
    }
    setUser(storedAuth.user);
    setIsRemembered(!!storedAuth.remember);
    trackUser(storedAuth.user);
    confirmKept(storedAuth);
    setIsLoading(false);
    return () => { turn.current += 1; };
  }, [confirmKept]);

  /**
   * After a sign-in answer (koott-b has set the session cookie): keep the user.
   * `options`: { remember, method } (or a boolean for remember); remember defaults to on.
   */
  const login = useCallback((userData, options) => {
    let rememberPreference;
    if (typeof options === 'boolean') {
      rememberPreference = options;
    } else if (options && typeof options === 'object' && 'remember' in options) {
      rememberPreference = options.remember;
    } else {
      rememberPreference = true;
    }

    turn.current += 1;
    setUser(userData);
    setIsRemembered(!!rememberPreference);
    setIsConfirming(false);
    storeAuthData({ user: userData, remember: !!rememberPreference });
    trackUser(userData);
    // Koott analytics: link this visitor to the account (login / registration)
    if (!userData?.role || userData.role === 'client') {
      identifyVisitor((options && typeof options === 'object' && options.method) || 'password');
    }
  }, []);

  /**
   * Log out: koott-b ends the session first (POST /auth/logout revokes it and
   * clears the cookie; started before anything is forgotten), then this browser
   * forgets the user, then Supabase is signed out too (10.1). Resolves once the
   * server has answered (or could not be reached).
   */
  const logout = useCallback(() => {
    const ended = endServerSession();
    turn.current += 1;
    setUser(null);
    setIsRemembered(false);
    setIsConfirming(false);
    clearAuthData();
    // Story 5.1: the cached account reads go with the user.
    clearClientReads();
    resetUser();
    setTrackedUser(null);
    // Story 10.1: also sign out of Supabase, so a Supabase session left in this
    // browser can't sign anyone back in at /auth/callback.
    signOutOfSupabase().catch(() => {});
    return ended;
  }, []);

  const isAuthenticated = useCallback(() => !!user, [user]);

  const hasRole = (role) => {
    if (!user) return false;
    // Superadmin has access to all roles
    if (user.role === 'superadmin') {
      return true;
    }
    return user.role === role;
  };

  const hasAnyRole = (roles) => {
    if (!user) return false;
    // Superadmin has access to all roles
    if (user.role === 'superadmin') {
      return true;
    }
    return roles.includes(user.role);
  };

  const value = {
    user,
    isLoading,
    isConfirming,
    login,
    logout,
    recheckSession,
    isAuthenticated,
    hasRole,
    hasAnyRole,
    isRemembered,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/**
 * The same context as useAuth, or null outside an AuthProvider (story 2.1: the
 * site frame's parts also render on the kit page and in unit tests, with no
 * provider around them; there they draw the signed-out frame).
 */
export function useOptionalAuth() {
  return useContext(AuthContext) ?? null;
}
