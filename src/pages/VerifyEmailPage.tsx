import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthCard } from '../components/AuthCard';
import { api, ApiError, getAccessToken } from '../lib/api';
import { homePath, useAuth } from '../lib/auth';
import type { PublicUser } from '../lib/types';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const { user, ready, setSession } = useAuth();
  const [status, setStatus] = useState<'idle' | 'working' | 'ok' | 'error'>('idle');
  const [message, setMessage] = useState('Open the verification link in your email. Check your spam folder if it hasn’t arrived.');
  const pending = useRef<{ token: string; result: Promise<PublicUser> } | null>(null);

  useEffect(() => {
    if (!ready || !token) return;
    let cancelled = false;
    setStatus('working');
    // The link can only be redeemed once, including during StrictMode effect replay.
    if (pending.current?.token !== token) {
      pending.current = {
        token,
        result: api<PublicUser>('/api/auth/verify-email', {
          method: 'POST', auth: false, body: { token },
        }),
      };
    }
    void pending.current.result.then((verified) => {
      if (cancelled) return;
      const access = getAccessToken();
      if (access && user?.id === verified.id && !user.emailVerified) {
        setSession(verified, access);
      }
      setStatus('ok');
    }).catch((err) => {
      if (cancelled) return;
      setStatus('error');
      setMessage(err instanceof ApiError ? err.message : 'Verification failed. Try opening the link again.');
    });
    return () => { cancelled = true; };
  }, [ready, token, user, setSession]);

  const verified = status === 'ok' || (!token && user?.emailVerified);
  const busy = !ready || status === 'working';
  const canResend = user && !user.emailVerified && !verified;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canResend) {
      navigate(user ? homePath(user) : '/login', { replace: true });
      return;
    }
    setStatus('working');
    try {
      const result = await api<{ sent: boolean }>('/api/auth/resend-verification', { method: 'POST' });
      setStatus(result.sent ? 'idle' : 'ok');
      setMessage('A new verification email was sent. Use the most recent link.');
      if (!result.sent) {
        const me = await api<PublicUser>('/api/auth/me');
        const access = getAccessToken();
        if (access) setSession(me, access);
      }
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof ApiError ? err.message : 'Could not resend the email. Try again.');
    }
  }

  return (
    <AuthCard
      title={verified ? 'Email verified' : 'Verify your email'}
      subtitle={verified ? 'Your email address is confirmed.' : message}
      onSubmit={onSubmit}
      submitLabel={canResend ? 'Resend email' : user ? 'Continue' : 'Back to sign in'}
      busy={busy}
      footer={canResend && <Link className="font-semibold text-brand" to="/app">Go to dashboard</Link>}
    >
      <p role={status === 'error' ? 'alert' : 'status'} className="text-sm text-muted">
        {busy ? 'Please wait…' : verified ? 'You can now continue to QuickReview.' :
          user ? 'QuickReview will never ask for your password by email.' : 'Sign in to request another verification link.'}
      </p>
    </AuthCard>
  );
}
