import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError, getAccessToken } from '../lib/api';
import { useAuth } from '../lib/auth';
import {
  clearImpersonateResume,
  peekImpersonateResume,
  releaseImpersonateLock,
  tryImpersonateLock,
} from '../lib/impersonation-pending';
import type { PublicUser } from '../lib/types';

// ponytail: one login-as per ticket (React StrictMode runs effects twice in dev).
const enterByTicket = new Map<string, Promise<void>>();

export function ImpersonatePage() {
  const [searchParams] = useSearchParams();
  const ticket = searchParams.get('ticket')?.trim() ?? '';
  const navigate = useNavigate();
  const { setSession, rememberImpersonation } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ticket) {
      setError('Missing sign-in ticket. Open the merchant panel again from Super Admin.');
      return;
    }

    let existing = enterByTicket.get(ticket);
    if (!existing) {
      existing = (async () => {
        if (!tryImpersonateLock(ticket)) {
          return;
        }
        const resume = peekImpersonateResume(ticket);
        if (!resume) {
          releaseImpersonateLock(ticket);
          if (getAccessToken()) {
            navigate('/app', { replace: true });
            return;
          }
          throw new Error('RESUME_MISSING');
        }
        try {
          const session = await api<{ user: PublicUser; accessToken: string }>('/api/auth/login-as', {
            method: 'POST',
            auth: false,
            body: { token: ticket },
          });
          clearImpersonateResume(ticket);
          rememberImpersonation(resume);
          setSession(session.user, session.accessToken);
          navigate('/app', { replace: true });
        } finally {
          releaseImpersonateLock(ticket);
        }
      })();
      enterByTicket.set(ticket, existing);
    }

    void existing.catch((err: unknown) => {
      if (err instanceof Error && err.message === 'RESUME_MISSING') {
        setError('This panel link expired or was already used. Open it again from Merchant 360.');
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Could not open the merchant panel.');
    });
  }, [ticket, navigate, rememberImpersonation, setSession]);

  if (error) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 py-12 text-center">
        <h1 className="text-lg font-semibold text-ink">Could not open panel</h1>
        <p className="text-sm text-muted">{error}</p>
        <Link to="/admin" className="text-sm font-semibold text-brand hover:text-brand-dark">
          Back to Super Admin
        </Link>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh items-center justify-center text-sm text-muted">
      Opening merchant workspace…
    </div>
  );
}