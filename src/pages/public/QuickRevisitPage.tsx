import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Gift, Loader2, Lock, PartyPopper, Sparkles, Target } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import {
  GuestPlanBlocked,
  guestPlanBlockFromApiError,
  type GuestPlanBlockReason,
} from '../../components/GuestPlanBlocked';
import { BrandMark } from '../../components/BrandMark';
import {
  clearQuickRevisitGuestSession,
  deviceSessionIdForCode,
  readQuickRevisitGuestSession,
  writeQuickRevisitGuestSession,
} from '../../lib/revisit-guest-session';
import { RevisitVisitStampGrid } from '../../components/revisit/RevisitVisitStampGrid';

type PublicPage = {
  code: string;
  businessName: string;
  customerNameMode: 'optional' | 'required';
  storePath?: string | null;
};

type CheckInResult = {
  outcome: string;
  businessName: string;
  customer: { name: string | null; mobileMasked: string };
  totalVisits: number;
  alreadyCheckedInToday: boolean;
  progress: {
    hasRewards: boolean;
    nextReward: {
      name: string;
      description: string | null;
      threshold: number;
      rewardValue: string | null;
    } | null;
    remaining: number;
    progressCurrent: number;
    progressTarget: number;
    progressInSpan?: number;
    progressSpan?: number;
  };
  unlockedReward: {
    name: string;
    rewardCode: string;
    customerRewardId: string;
  } | null;
  entitledRewards: {
    id: string;
    name: string;
    description: string | null;
    rewardValue: string | null;
    rewardCode: string;
    unlockedAt: string;
  }[];
  upcomingRewards?: {
    id: string;
    name: string;
    description: string | null;
    rewardValue: string | null;
    visitThreshold: number;
    visitsRemaining: number;
  }[];
};

type Step = 'form' | 'result';

function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

function RevisitBackButton({ storePath }: { storePath?: string | null }) {
  const navigate = useNavigate();
  const className =
    'inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3 py-2 text-sm font-semibold text-ink shadow-sm hover:border-brand/40';

  if (storePath) {
    return (
      <Link to={storePath} className={className}>
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
        Back to store
      </Link>
    );
  }

  return (
    <button type="button" onClick={() => navigate(-1)} className={className}>
      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
      Back
    </button>
  );
}

export function QuickRevisitPage() {
  const { code = '' } = useParams();
  const [page, setPage] = useState<PublicPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planBlock, setPlanBlock] = useState<GuestPlanBlockReason | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<Step>('form');
  const [mobile, setMobile] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const deviceSessionId = useRef('');
  if (!deviceSessionId.current && code) {
    deviceSessionId.current = deviceSessionIdForCode(code);
  }

  async function loadGuestDashboard(
    mobileNumber: string,
    guestName?: string,
    options?: { recordVisit?: boolean },
  ) {
    const path = `/api/public/quick-revisit/${encodeURIComponent(code)}`;
    if (options?.recordVisit !== false) {
      const data = await api<CheckInResult>(`${path}/check-in`, {
        method: 'POST',
        auth: false,
        body: {
          mobile: mobileNumber,
          name: guestName?.trim() || undefined,
          idempotencyKey: newIdempotencyKey(),
          sessionId: deviceSessionId.current,
        },
      });
      return data;
    }
    return api<CheckInResult>(`${path}/wallet`, {
      method: 'POST',
      auth: false,
      body: { mobile: mobileNumber },
    });
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      setPlanBlock(null);
      setStep('form');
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
            const dashboard = await loadGuestDashboard(saved.mobile, saved.name, {
              recordVisit: true,
            });
            if (!cancelled) {
              setResult(dashboard);
              setStep('result');
            }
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
  }, [code]);

  const progressPct = useMemo(() => {
    if (!result?.progress.nextReward) return 100;
    const { progressCurrent, progressTarget } = result.progress;
    if (!progressTarget) return 0;
    return Math.min(100, Math.round((progressCurrent / progressTarget) * 100));
  }, [result]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const data = await loadGuestDashboard(mobile, name.trim() || undefined, { recordVisit: true });
      writeQuickRevisitGuestSession(code, {
        mobile: mobile.trim(),
        name: name.trim() || undefined,
      });
      setResult(data);
      setStep('result');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not record your visit');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-brand/5 to-paper text-sm text-muted">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );
  }

  if (planBlock && !page) {
    return <GuestPlanBlocked reason={planBlock} detail={error} />;
  }

  if (error && !page) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper px-4">
        <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 text-center shadow-sm">
          <BrandMark className="mx-auto !h-8" />
          <p className="mt-6 text-lg font-semibold text-ink">Unavailable</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
        </div>
      </div>
    );
  }

  if (!page) return null;

  const upcoming = result?.upcomingRewards ?? [];
  const showRewardProgram = Boolean(result?.progress.hasRewards);

  return (
    <div className="min-h-dvh bg-gradient-to-b from-brand/8 via-paper to-paper px-4 py-6 pb-10">
      <div className="mx-auto w-full max-w-md">
        <header className="flex items-center justify-between gap-3">
          {page.storePath || step === 'result' ? (
            <RevisitBackButton storePath={page.storePath} />
          ) : (
            <span className="w-24" aria-hidden />
          )}
          <BrandMark className="!h-7 opacity-80" />
          <span className="w-24" aria-hidden />
        </header>

        {step === 'form' ? (
          <div className="mt-8 rounded-3xl border border-line/80 bg-white p-6 shadow-lg shadow-brand/5">
            <p className="text-center text-sm font-medium text-muted">Welcome to</p>
            <h1 className="mt-1 text-center text-2xl font-bold tracking-tight text-ink">
              {page.businessName}
            </h1>
            <p className="mt-2 text-center text-sm text-muted">
              Track your visits &amp; unlock rewards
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

              {page.customerNameMode === 'required' || name ? (
                <label className="block">
                  <span className="text-sm font-semibold text-ink">
                    Your name {page.customerNameMode === 'optional' ? '(optional)' : ''}
                  </span>
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Add your name"
                    className="mt-2 w-full rounded-2xl border border-line px-4 py-3 text-base outline-none ring-brand focus:ring-2"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required={page.customerNameMode === 'required'}
                  />
                </label>
              ) : (
                <button
                  type="button"
                  className="text-sm font-semibold text-brand"
                  onClick={() => setName(' ')}
                >
                  + Add your name
                </button>
              )}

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
        ) : null}

        {step === 'result' && result ? (
          <div className="mt-8 space-y-5">
            {result.unlockedReward ? (
              <div className="rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-white p-6 text-center shadow-lg">
                <PartyPopper className="mx-auto h-10 w-10 text-amber-500" />
                <p className="mt-3 text-lg font-bold text-ink">Congratulations!</p>
                <p className="text-sm text-muted">You&apos;ve unlocked</p>
                <p className="mt-2 text-2xl font-extrabold text-brand">{result.unlockedReward.name}</p>
                <p className="mt-4 font-mono text-sm tracking-widest text-ink">
                  REWARD CODE: {result.unlockedReward.rewardCode}
                </p>
                <p className="mt-3 text-xs text-muted">Show this reward to staff</p>
              </div>
            ) : null}

            <div className="rounded-3xl border border-line bg-white p-6 text-center shadow-lg">
              {result.alreadyCheckedInToday ? (
                <>
                  <p className="text-lg font-semibold text-ink">You&apos;re already checked in today! 😊</p>
                  <p className="mt-1 text-sm text-muted">Visit count stays the same</p>
                </>
              ) : (
                <p className="text-lg font-semibold text-ink">
                  Welcome back{result.customer.name ? `, ${result.customer.name.trim()}` : ''}! 👋
                </p>
              )}

              <div className="mt-6">
                <p className="text-sm font-bold uppercase tracking-widest text-muted">Your visit card</p>
                <div className="mt-4">
                  <RevisitVisitStampGrid totalVisits={result.totalVisits} size="md" />
                </div>
              </div>

              <p className="mt-6 text-sm text-muted">
                <span className="text-2xl font-black tabular-nums text-brand">{result.totalVisits}</span>
                {' '}
                {result.totalVisits === 1 ? 'visit' : 'visits'} completed
              </p>

              {!showRewardProgram ? (
                <p className="mt-6 text-base font-medium text-ink">Thank you for coming back!</p>
              ) : null}
            </div>

            {showRewardProgram ? (
              <div className="rounded-3xl border border-line bg-white p-6 shadow-lg">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Gift className="h-4 w-4 text-brand" aria-hidden />
                  Entitled rewards
                </div>
                <p className="mt-1 text-xs text-muted">Redeem these on your next visit.</p>
                {(result.entitledRewards?.length ?? 0) > 0 ? (
                  <ul className="mt-4 space-y-3">
                    {(result.entitledRewards ?? []).map((offer) => (
                      <li
                        key={offer.id}
                        className="rounded-2xl border border-brand/25 bg-brand/5 px-4 py-4 text-left"
                      >
                        <p className="font-bold text-ink">{offer.name}</p>
                        {offer.rewardValue ? (
                          <p className="mt-1 text-sm text-muted">{offer.rewardValue}</p>
                        ) : null}
                        {offer.description ? (
                          <p className="mt-1 text-sm text-muted">{offer.description}</p>
                        ) : null}
                        <p className="mt-3 font-mono text-xs tracking-widest text-brand">
                          {offer.rewardCode}
                        </p>
                        <p className="mt-1 text-xs text-muted">Show this code to staff</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-2xl bg-paper px-4 py-3 text-sm text-muted">
                    No rewards to redeem yet. Keep visiting to unlock offers.
                  </p>
                )}
              </div>
            ) : null}

            {showRewardProgram && upcoming.length > 0 ? (
              <div className="rounded-3xl border border-line bg-white p-6 shadow-lg">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Target className="h-4 w-4 text-brand" aria-hidden />
                  Upcoming rewards
                </div>
                <p className="mt-1 text-xs text-muted">Unlock these by reaching visit goals.</p>
                <ul className="mt-4 space-y-3">
                  {upcoming.map((goal, index) => {
                    const isNext = index === 0;
                    const pct =
                      isNext && result.progress.nextReward
                        ? progressPct
                        : Math.min(
                            100,
                            Math.round((result.totalVisits / goal.visitThreshold) * 100),
                          );
                    return (
                      <li
                        key={goal.id}
                        className="rounded-2xl border border-line bg-paper px-4 py-4 text-left"
                      >
                        <div className="flex items-start gap-3">
                          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-ink">{goal.name}</p>
                            {goal.rewardValue ? (
                              <p className="mt-1 text-sm text-muted">{goal.rewardValue}</p>
                            ) : null}
                            {goal.description ? (
                              <p className="mt-1 text-sm text-muted">{goal.description}</p>
                            ) : null}
                            <p className="mt-2 text-sm font-semibold text-brand">
                              {goal.visitsRemaining} more visit{goal.visitsRemaining === 1 ? '' : 's'} (
                              {goal.visitThreshold} total)
                            </p>
                            {isNext ? (
                              <div className="mt-3">
                                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                                  <Sparkles className="h-3.5 w-3.5 text-brand" aria-hidden />
                                  Next goal
                                </div>
                                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
                                  <div
                                    className="h-full rounded-full bg-brand transition-all"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <p className="mt-1 text-xs text-muted">
                                  {result.progress.progressCurrent} / {result.progress.progressTarget}{' '}
                                  visits
                                </p>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <button
              type="button"
              className="w-full text-center text-sm font-semibold text-muted underline-offset-2 hover:text-ink hover:underline"
              onClick={() => {
                clearQuickRevisitGuestSession(code);
                setStep('form');
                setResult(null);
                setMobile('');
                setName('');
                setError(null);
              }}
            >
              Use a different number
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
