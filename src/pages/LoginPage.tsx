import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthCard, Field, inputClass, PasswordField } from '../components/AuthCard';
import { api, ApiError } from '../lib/api';
import { homePath, useAuth } from '../lib/auth';
import type { PublicUser } from '../lib/types';

export function LoginPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { setSession } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: PublicUser; accessToken: string }>('/api/auth/login', {
        method: 'POST',
        auth: false,
        body: {
          email: String(form.get('email') ?? ''),
          password: String(form.get('password') ?? ''),
        },
      });
      setSession(data.user, data.accessToken);
      const home = homePath(data.user);
      const from = state?.from;
      const resume = data.user.emailVerified && typeof from === 'string' &&
        (from === home || from.startsWith(home + '/') || from.startsWith(home + '?') || from.startsWith(home + '#'));
      navigate(resume ? from : home, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error && err.message
            ? err.message
            : 'Could not sign in',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to your QuickReview workspace."
      onSubmit={onSubmit}
      submitLabel="Sign in"
      busy={busy}
      error={error}
      footer={
        <>
          New here?{' '}
          <Link className="whitespace-nowrap font-semibold text-brand" to="/register">
            Create an account
          </Link>
        </>
      }
    >
      {state?.resetComplete && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-700">Password updated. Sign in with your new password.</p>}
      <Field label="Email">
        <input className={inputClass} name="email" type="email" autoComplete="username" placeholder="you@example.com" required />
      </Field>
      <PasswordField current />
    </AuthCard>
  );
}
