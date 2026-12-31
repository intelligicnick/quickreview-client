import { useState } from 'react';
import { Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';

export function ImpersonationBanner() {
  const { user, impersonation, exitImpersonation, signOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!impersonation) return null;

  async function exit() {
    setBusy(true);
    setError(null);
    try {
      const admin = await exitImpersonation();
      if (!admin) {
        navigate('/', { replace: true });
        return;
      }
      navigate('/admin', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 400)) {
        await signOut();
        navigate('/', { replace: true });
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Could not return to Super Admin');
      setBusy(false);
    }
  }

  return (
    <div className="viewing-as col-span-full bg-ink px-4 text-[13px] leading-5 text-white">
      <div className="flex flex-wrap items-center justify-between gap-x-3 md:min-h-9 md:justify-center">
        <p className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
          <Eye size={16} aria-hidden />
          <span>Viewing as <strong className="font-semibold">{user?.name}</strong></span>
        </p>
        <button
          type="button"
          onClick={() => void exit()}
          disabled={busy}
          className="inline-flex min-h-11 items-center rounded-lg font-semibold underline focus-visible:outline-white disabled:opacity-60 md:min-h-6 md:border md:border-muted md:px-2.5 md:text-xs md:no-underline"
        >
          {busy ? 'Returning…' : 'Exit to Super Admin'}
        </button>
      </div>
      {error ? <p className="pb-2 text-sm md:text-center">{error}</p> : null}
    </div>
  );
}
