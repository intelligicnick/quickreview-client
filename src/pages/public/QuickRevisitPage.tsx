import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import {
  GuestPlanBlocked,
  guestPlanBlockFromApiError,
  type GuestPlanBlockReason,
} from '../../components/GuestPlanBlocked';
import { BrandMark } from '../../components/BrandMark';
import { GuestPoweredBy } from '../../components/GuestPoweredBy';
import {
  clearQuickRevisitGuestSession,
  deviceSessionIdForCode,
  readQuickRevisitGuestSession,
  writeQuickRevisitGuestSession,
} from '../../lib/revisit-guest-session';
import { newRevisitIdempotencyKey, revisitCheckIn, type RevisitCheckInResult } from '../../lib/revisit-check-in';
import { normalizeMobile } from '../../lib/normalize-mobile';
import { Button } from '../../components/ui';
import {
  RevisitBack, RevisitGuestForm, RevisitGuestFrame, RevisitGuestResult, RevisitMenuLink,
} from '../../components/revisit/RevisitGuestView';

type PublicPage = {
  code: string;
  businessName: string;
  customerNameMode: 'optional' | 'required';
  storePath?: string | null;
};

function Centered({ children }: { children: ReactNode }) {
  return (
    <main className="merchant-theme flex min-h-dvh flex-col items-center justify-center gap-3 bg-white px-6 text-center">
      {children}
    </main>
  );
}

export function QuickRevisitPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState<PublicPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planBlock, setPlanBlock] = useState<GuestPlanBlockReason | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [mobile, setMobile] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<RevisitCheckInResult | null>(null);
  const deviceSessionId = useRef('');
  if (!deviceSessionId.current && code) {
    deviceSessionId.current = deviceSessionIdForCode(code);
  }

  function checkIn(mobileNumber: string, guestName?: string) {
    return revisitCheckIn(code, {
      mobile: mobileNumber,
      name: guestName?.trim() || undefined,
      idempotencyKey: newRevisitIdempotencyKey(),
      sessionId: deviceSessionId.current,
    });
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      setPlanBlock(null);
      setResult(null);
      try {
        const data = await api<PublicPage>(
          `/api/public/quick-revisit/${encodeURIComponent(code)}`,
          { auth: false },
        );
        if (cancelled) return;
        setPage(data);

        const saved = readQuickRevisitGuestSession(code);
        if (saved) {
          setMobile(saved.mobile);
          if (saved.name) setName(saved.name);
          try {
            const dashboard = await checkIn(saved.mobile, saved.name);
            if (!cancelled) setResult(dashboard);
          } catch {
            if (!cancelled) clearQuickRevisitGuestSession(code);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setPage(null);
          setPlanBlock(guestPlanBlockFromApiError(err));
          setError(
            err instanceof ApiError
              ? err.message
              : 'This Quick Revisit link is not available',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restore once per code
  }, [code, attempt]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const normalized = normalizeMobile(mobile);
    if (!normalized.ok) return setError(normalized.message);
    if (page?.customerNameMode === 'required' && !name.trim()) return setError('Please add your name to continue');
    setSubmitting(true);
    setError(null);
    try {
      const data = await checkIn(mobile, name);
      writeQuickRevisitGuestSession(code, {
        mobile: mobile.trim(),
        name: name.trim() || undefined,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not record your visit');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <Centered>
        <span role="status">
          <LoaderCircle aria-hidden className="size-6 text-brand motion-safe:animate-spin" />
          <span className="sr-only">Loading</span>
        </span>
      </Centered>
    );
  }

  if (planBlock && !page) {
    return <GuestPlanBlocked reason={planBlock} detail={error} />;
  }

  if (error && !page) {
    return (
      <Centered>
        <BrandMark className="mb-3 h-8!" />
        <h1 className="text-base/[23px] font-semibold">Unavailable</h1>
        <p className="max-w-sm text-[15px]/[22px] text-muted">{error}</p>
        <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
      </Centered>
    );
  }

  if (!page) return null;

  const back = result
    ? !page.storePath && <RevisitBack onClick={() => navigate(-1)} />
    : page.storePath && <RevisitBack to={page.storePath} />;

  return (
    <main className="merchant-theme mx-auto flex min-h-dvh max-w-lg flex-col bg-white md:border-x md:border-line">
      <RevisitGuestFrame businessName={page.businessName} back={back}>
        {result ? (
          <RevisitGuestResult result={result} businessName={page.businessName} action={page.storePath && <RevisitMenuLink to={page.storePath} />}>
            <button
              type="button"
              className="-my-2 min-h-11 cursor-pointer self-center rounded-lg px-3 text-sm font-semibold text-body hover:text-ink hover:underline"
              onClick={() => {
                clearQuickRevisitGuestSession(code);
                setResult(null);
                setMobile('');
                setName('');
                setError(null);
              }}
            >
              Use a different number
            </button>
          </RevisitGuestResult>
        ) : (
          <RevisitGuestForm
            businessName={page.businessName}
            nameRequired={page.customerNameMode === 'required'}
            mobile={mobile} name={name} onMobile={setMobile} onName={setName}
            onSubmit={(e) => void onSubmit(e)} submitting={submitting} error={error}
          />
        )}
        <GuestPoweredBy compact showQuickPick className="mt-8 w-full shrink-0" />
      </RevisitGuestFrame>
    </main>
  );
}
