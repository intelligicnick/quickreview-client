import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthCard, Field, inputClass } from '../components/AuthCard';
import { api, ApiError } from '../lib/api';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api('/api/auth/forgot-password', {
        method: 'POST',
        auth: false,
        body: { email: String(form.get('email') ?? '') },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send reset email');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthCard
        title="Check your email"
        subtitle="If that account exists, we sent a reset link. Check your spam folder if it hasn’t arrived."
        onSubmit={(event) => {
          event.preventDefault();
          navigate('/login', { replace: true });
        }}
        submitLabel="Back to sign in"
      >
        {null}
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Forgot password"
      subtitle="We’ll email a reset link if the account exists."
      onSubmit={onSubmit}
      submitLabel="Send reset link"
      busy={busy}
      error={error}
      footer={
        <Link className="font-semibold text-brand" to="/login">
          Back to sign in
        </Link>
      }
    >
      <Field label="Email">
        <input className={inputClass} name="email" type="email" autoComplete="email" required />
      </Field>
    </AuthCard>
  );
}
