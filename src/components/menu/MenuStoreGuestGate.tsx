import { useRef, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { BrandMark } from '../BrandMark';
import { normalizeMobile } from '../../lib/normalize-mobile';
import { newRevisitIdempotencyKey, revisitCheckIn, type RevisitCheckInResult } from '../../lib/revisit-check-in';
import { writeQuickRevisitGuestSession, deviceSessionIdForCode } from '../../lib/revisit-guest-session';
import { writeStoreGuestSession, type StoreGuestSession } from '../../lib/store-guest-session';

type Props = {
  slug: string;
  locationName: string;
  revisitCode: string | null;
  customerNameMode: 'optional' | 'required' | null;
  onUnlocked: (session: StoreGuestSession, revisit: RevisitCheckInResult | null) => void;
};

export function MenuStoreGuestGate({
  slug,
  locationName,
  revisitCode,
  customerNameMode,
  onUnlocked,
}: Props) {
  const [mobile, setMobile] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const deviceSessionId = useRef('');
  if (!deviceSessionId.current && revisitCode) {
    deviceSessionId.current = deviceSessionIdForCode(revisitCode);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const normalized = normalizeMobile(mobile);
    if (!normalized.ok) {
      setError(normalized.message);
      return;
    }
    const displayMobile = normalized.national;
    const trimmedName = name.trim();
    if (customerNameMode === 'required' && !trimmedName) {
      setError('Please add your name to continue');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      let revisit: RevisitCheckInResult | null = null;
      if (revisitCode) {
        revisit = await revisitCheckIn(revisitCode, {
          mobile: displayMobile,
          name: trimmedName || undefined,
          idempotencyKey: newRevisitIdempotencyKey(),
          sessionId: deviceSessionId.current,
        });
        writeQuickRevisitGuestSession(revisitCode, {
          mobile: displayMobile,
          name: trimmedName || undefined,
        });
      }

      const session: StoreGuestSession = { mobile: displayMobile, name: trimmedName || undefined };
      writeStoreGuestSession(slug, session);
      onUnlocked(session, revisit);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify your number');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-b from-brand/8 via-paper to-paper px-4 py-8">
      <BrandMark className="mx-auto !h-7 opacity-80" />
      <div className="mx-auto mt-8 w-full max-w-md rounded-3xl border border-line/80 bg-white p-6 shadow-lg shadow-brand/5">
        <p className="text-center text-sm font-medium text-muted">Welcome to</p>
        <h1 className="mt-1 text-center text-2xl font-bold tracking-tight text-ink">{locationName}</h1>
        <p className="mt-2 text-center text-sm text-muted">
          Enter your mobile to browse, order{revisitCode ? ', and see your visit rewards' : ''}.
        </p>

        <form className="mt-8 space-y-4" onSubmit={(e) => void onSubmit(e)}>
          <label className="block">
            <span className="text-sm font-semibold text-ink">Mobile number</span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="10-digit mobile"
              className="mt-2 w-full rounded-2xl border border-line px-4 py-4 text-lg tracking-wide outline-none ring-brand focus:ring-2"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              required
            />
          </label>

          {revisitCode && (customerNameMode === 'required' || name) ? (
            <label className="block">
              <span className="text-sm font-semibold text-ink">
                Your name {customerNameMode === 'optional' ? '(optional)' : ''}
              </span>
              <input
                type="text"
                autoComplete="name"
                placeholder="Add your name"
                className="mt-2 w-full rounded-2xl border border-line px-4 py-3 text-base outline-none ring-brand focus:ring-2"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required={customerNameMode === 'required'}
              />
            </label>
          ) : revisitCode ? (
            <button
              type="button"
              className="text-sm font-semibold text-brand"
              onClick={() => setName(' ')}
            >
              + Add your name
            </button>
          ) : null}

          {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand text-lg font-bold text-white shadow-md shadow-brand/25 hover:bg-brand-dark disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
            Continue
          </button>
        </form>
      </div>
    </div>
  );
}