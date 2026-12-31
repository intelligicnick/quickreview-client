import { useRef, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Alert, Button, Field } from '../ui';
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
    <main className="merchant-theme flex min-h-dvh flex-col items-center bg-paper px-4 py-8">
      <BrandMark />
      <div className="mt-8 w-full max-w-sm rounded-xl border border-line bg-white p-5">
        <p className="text-center text-sm text-muted">Welcome to</p>
        <h1 className="mt-1 text-center text-2xl/8 font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">{locationName}</h1>
        <p className="mt-2 text-center text-[15px]/[22px] text-muted">
          Enter your mobile to browse, order{revisitCode ? ', and see your visit rewards' : ''}.
        </p>
        <form className="mt-6 flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
          <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="10-digit mobile"
            value={mobile} onChange={(e) => setMobile(e.target.value)} required />
          {revisitCode && (customerNameMode === 'required' || name) ? (
            <Field label={customerNameMode === 'optional' ? 'Your name (optional)' : 'Your name'} type="text" autoComplete="name"
              placeholder="Add your name" value={name} onChange={(e) => setName(e.target.value)} required={customerNameMode === 'required'} />
          ) : revisitCode ? (
            <Button variant="link" className="self-start" onClick={() => setName(' ')}><Plus aria-hidden />Add your name</Button>
          ) : null}
          {error ? <Alert variant="error">{error}</Alert> : null}
          <Button type="submit" loading={submitting} className="w-full md:min-h-11!">Continue</Button>
        </form>
      </div>
    </main>
  );
}
