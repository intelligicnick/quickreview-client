import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthCard, PasswordField } from '../components/AuthCard';
import { api, ApiError } from '../lib/api';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api('/api/auth/reset-password', {
        method: 'POST',
        auth: false,
        body: {
          token,
          password: String(form.get('password') ?? ''),
        },
      });
      navigate('/login', { replace: true, state: { resetComplete: true } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset password');
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthCard
        title="Reset link missing"
        subtitle="Open the link from your email, or request a new one."
        onSubmit={(event) => {
          event.preventDefault();
          navigate('/forgot-password', { replace: true });
        }}
        submitLabel="Request a new link"
      >
        {null}
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Set a new password"
      subtitle="Choose a new password for your QuickReview account."
      onSubmit={onSubmit}
      submitLabel="Update password"
      busy={busy}
      error={error}
      footer={
        <Link className="font-semibold text-brand" to="/login">
          Back to sign in
        </Link>
      }
    >
      <PasswordField />
    </AuthCard>
  );
}
