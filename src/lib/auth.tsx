import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { api, ApiError, getAccessToken, setAccessToken, tryRefresh } from './api';
import { clearAdminResume, readAdminResume, writeAdminResume, type AdminResume } from './impersonation';
import { isStandaloneDisplay } from './pwa';
import { clearSessionHint, hasSessionHint, markSessionHint } from './session-hint';
import type { PublicUser } from './types';

type AuthContextValue = {
  user: PublicUser | null;
  ready: boolean;
  impersonation: { actorName: string; actorEmail: string } | null;
  setSession: (user: PublicUser, accessToken: string) => void;
  clearSession: () => void;
  signOut: () => Promise<void>;
  rememberImpersonation: (resume: AdminResume) => void;
  forgetImpersonation: () => void;
  exitImpersonation: () => Promise<PublicUser | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function homePath(user: PublicUser): string {
  if (!user.emailVerified) return '/verify-email';
  if (user.isSuperAdmin) return '/admin';
  return '/app';
}

function isAuthFormPath(pathname: string): boolean {
  return ['/login', '/register', '/forgot-password', '/reset-password'].includes(pathname);
}

function isPublicGuestPath(pathname: string): boolean {
  return /^\/(r|q|c|go|menu|quick-revisit)\//.test(pathname);
}

/**
 * Only auth forms may silently restore (e.g. "already signed in" on /login).
 * Landing (/) never calls refresh — avoids cookie restore → auto redirect to /admin.
 */
function shouldRestoreOnAuthForm(pathname: string): boolean {
  if (hasSessionHint() && isAuthFormPath(pathname)) return true;
  if (isStandaloneDisplay() && pathname === '/login') return true;
  return false;
}

export function postSignOutPath(): string {
  return isStandaloneDisplay() ? '/login' : '/';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [ready, setReady] = useState(false);
  const [resume, setResume] = useState<AdminResume | null>(null);
  const restoreGenRef = useRef(0);

  function invalidateRestore() {
    restoreGenRef.current += 1;
  }

  function applyClearSession() {
    invalidateRestore();
    clearSessionHint();
    clearAdminResume();
    setResume(null);
    setAccessToken(null);
    setUser(null);
  }

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      const gen = restoreGenRef.current;
      const ok = await tryRefresh();
      if (!ok || cancelled || gen !== restoreGenRef.current) return;
      try {
        let me: PublicUser | undefined;
        for (let attempt = 0; attempt < 8; attempt++) {
          try {
            me = await api<PublicUser>('/api/auth/me');
            break;
          } catch (err) {
            const retry = err instanceof ApiError && (err.status === 429 || err.status >= 500);
            if (!retry || attempt === 7) throw err;
            await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
            if (cancelled || gen !== restoreGenRef.current) return;
          }
        }
        if (!me || cancelled || gen !== restoreGenRef.current) return;
        markSessionHint();
        if (me.isSuperAdmin) {
          clearAdminResume();
          setResume(null);
        } else {
          setResume(readAdminResume());
        }
        setUser(me);
      } catch (err) {
        if (gen === restoreGenRef.current) {
          const transient = err instanceof ApiError && (err.status === 429 || err.status >= 500);
          if (!transient) {
            setAccessToken(null);
            clearSessionHint();
          }
        }
      }
    }

    const pathname = window.location.pathname;
    if (pathname.startsWith('/impersonate')) {
      setReady(true);
      return () => {
        cancelled = true;
      };
    }

    const marketingOrGuest =
      pathname === '/' || isAuthFormPath(pathname) || isPublicGuestPath(pathname);

    if (marketingOrGuest && !shouldRestoreOnAuthForm(pathname)) {
      setReady(true);
      return;
    }

    // tryRefresh shares the network call. Each effect needs its own cancellation scope.
    void restoreSession().finally(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const impersonation =
      resume && user && !user.isSuperAdmin
        ? { actorName: resume.actorName, actorEmail: resume.actorEmail }
        : null;

    return {
      user,
      ready,
      impersonation,
      setSession: (next, token) => {
        invalidateRestore();
        markSessionHint();
        if (next.isSuperAdmin) {
          clearAdminResume();
          setResume(null);
        }
        setAccessToken(token);
        setUser(next);
      },
      clearSession: () => {
        flushSync(() => applyClearSession());
      },
      signOut: async () => {
        const hadSession = hasSessionHint();
        invalidateRestore();
        if (hadSession) {
          try {
            await api('/api/auth/logout', {
              method: 'POST',
              auth: Boolean(getAccessToken()),
              retry: false,
            });
          } catch {
            // Idempotent — cookie cleared locally below either way.
          }
        }
        clearSessionHint();
        flushSync(() => {
          clearAdminResume();
          setResume(null);
          setAccessToken(null);
          setUser(null);
        });
      },
      rememberImpersonation: (next) => {
        writeAdminResume(next);
        setResume(next);
      },
      forgetImpersonation: () => {
        clearAdminResume();
        setResume(null);
      },
      exitImpersonation: async () => {
        const stored = readAdminResume();
        if (!stored) {
          clearAdminResume();
          setResume(null);
          setAccessToken(null);
          setUser(null);
          return null;
        }
        const data = await api<{ user: PublicUser; accessToken: string }>('/api/auth/resume-admin', {
          method: 'POST',
          auth: false,
          body: { token: stored.resumeToken },
        });
        clearAdminResume();
        setResume(null);
        markSessionHint();
        setAccessToken(data.accessToken);
        setUser(data.user);
        return data.user;
      },
    };
  }, [user, ready, resume]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
