import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthCard, Field, inputClass, PasswordField } from '../components/AuthCard';
import { api, ApiError } from '../lib/api';
import { normalizeIndianPhoneInput } from '../lib/format-phone';
import { useAuth } from '../lib/auth';
import type { PublicUser } from '../lib/types';

export function RegisterPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: PublicUser; accessToken: string }>('/api/auth/register', {
        method: 'POST',
        auth: false,
        body: {
          name: String(form.get('name') ?? ''),
          mobile: String(form.get('mobile') ?? ''),
          email: String(form.get('email') ?? ''),
          password: String(form.get('password') ?? ''),
        },
      });
      setSession(data.user, data.accessToken);
      navigate('/verify-email', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create account');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="We’ll email you a link to verify your account."
      onSubmit={onSubmit}
      submitLabel="Create account"
      busy={busy}
      error={error}
      footer={
        <>
          Already have an account?{' '}
          <Link className="font-semibold text-brand" to="/login">
            Sign in
          </Link>
        </>
      }
    >
      <Field label="Name">
        <input className={inputClass} name="name" autoComplete="name" required minLength={2} />
      </Field>
      <Field label="Mobile number">
        <input
          className={inputClass}
          name="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="10-digit mobile"
          required
          minLength={10}
          maxLength={14}
          onChange={(e) => {
            e.target.value = normalizeIndianPhoneInput(e.target.value);
          }}
        />
      </Field>
      <Field label="Email">
        <input className={inputClass} name="email" type="email" autoComplete="email" required />
      </Field>
      <PasswordField />
      <p className="text-xs leading-5 text-body">
        By creating an account you agree to our{' '}
        <Link className="font-semibold text-brand" to="/terms">
          Terms
        </Link>{' '}
        and{' '}
        <Link className="font-semibold text-brand" to="/privacy-policy">
          Privacy Policy
        </Link>
        .
      </p>
    </AuthCard>
  );
}
