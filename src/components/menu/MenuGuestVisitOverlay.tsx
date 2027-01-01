import { useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api';
import { normalizeMobile } from '../../lib/normalize-mobile';
import { newRevisitIdempotencyKey, revisitCheckIn, type RevisitCheckInResult } from '../../lib/revisit-check-in';
import { deviceSessionIdForCode, writeQuickRevisitGuestSession } from '../../lib/revisit-guest-session';
import { writeStoreGuestSession, type StoreGuestSession } from '../../lib/store-guest-session';
import { GuestPoweredBy } from '../GuestPoweredBy';
import { RevisitBack, RevisitGuestForm, RevisitGuestFrame, RevisitGuestResult } from '../revisit/RevisitGuestView';

type Props = {
  slug: string;
  businessName: string;
  bannerImageUrl?: string | null;
  revisitCode: string;
  customerNameMode: 'optional' | 'required';
  initialResult?: RevisitCheckInResult | null;
  onClose: () => void;
  onSession: (session: StoreGuestSession, revisit: RevisitCheckInResult) => void;
};

export function MenuGuestVisitOverlay({
  slug, businessName, bannerImageUrl, revisitCode, customerNameMode, initialResult, onClose, onSession,
}: Props) {
  const [mobile, setMobile] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<RevisitCheckInResult | null>(initialResult ?? null);
  const deviceSessionId = useRef(deviceSessionIdForCode(revisitCode));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const normalized = normalizeMobile(mobile);
    if (!normalized.ok) return setError(normalized.message);
    if (customerNameMode === 'required' && !name.trim()) return setError('Please add your name to continue');
    setSubmitting(true);
    setError(null);
    try {
      const data = await revisitCheckIn(revisitCode, {
        mobile: normalized.national,
        name: name.trim() || undefined,
        idempotencyKey: newRevisitIdempotencyKey(),
        sessionId: deviceSessionId.current,
      });
      writeQuickRevisitGuestSession(revisitCode, { mobile: normalized.national, name: name.trim() || undefined });
      const session = { mobile: normalized.national, name: name.trim() || undefined };
      writeStoreGuestSession(slug, session);
      setResult(data);
      onSession(session, data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not record your visit');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="merchant-theme fixed inset-0 z-50 mx-auto flex max-w-lg flex-col bg-white">
      <RevisitGuestFrame businessName={businessName} bannerImageUrl={bannerImageUrl} back={<RevisitBack onClick={onClose} />}>
        {result ? (
          <RevisitGuestResult
            result={result}
            businessName={businessName}
            action={<button type="button" onClick={onClose} className="min-h-12 w-full rounded-lg bg-brand font-semibold text-white hover:bg-brand-dark">See the menu</button>}
          >
            <button type="button" className="min-h-11 cursor-pointer self-center text-sm font-semibold text-body hover:text-ink hover:underline"
              onClick={() => { setResult(null); setMobile(''); setName(''); setError(null); }}>
              Use a different number
            </button>
          </RevisitGuestResult>
        ) : (
          <RevisitGuestForm
            businessName={businessName}
            nameRequired={customerNameMode === 'required'}
            mobile={mobile} name={name} onMobile={setMobile} onName={setName}
            onSubmit={(e) => void onSubmit(e)} submitting={submitting} error={error}
          />
        )}
      </RevisitGuestFrame>
      <GuestPoweredBy compact showQuickPick className="shrink-0" />
    </div>
  );
}