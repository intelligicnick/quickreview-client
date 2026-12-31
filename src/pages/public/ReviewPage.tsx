import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { CircleCheck, Copy, LoaderCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import {
  GuestPlanBlocked,
  guestPlanBlockFromApiError,
  type GuestPlanBlockReason,
} from '../../components/GuestPlanBlocked';
import {
  GuestBrand,
  GuestFooter,
  GuestHeading,
  GuestQuestions,
  GuestRating,
  GuestStepHeader,
  guestLabel,
  guestTextarea,
} from '../../components/review/GuestReview';
import { DEFAULT_REVIEW_QUESTIONS, errorMessage } from '../../components/review/review-data';
import { Alert, Button, ErrorState, Segmented } from '../../components/ui';

type PublicReview = {
  name: string;
  address: string | null;
  googleReviewUrl: string | null;
  reviewQuestions: string[];
};

type Step = 'rate' | 'questions' | 'private' | 'generating' | 'draft' | 'thank-you';

const MAX_GENERATIONS = 2;
const ACTION = 'min-h-12! w-full text-[15px]!';

function frameSessionIdForCode(reviewCode: string): string {
  const key = `qr-frame-session-${reviewCode}`;
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return `ephemeral-${reviewCode}`;
  }
}

function GuestShell({ children }: { children: ReactNode }) {
  return (
    <main id="main-content" tabIndex={-1} className="merchant-theme flex min-h-dvh justify-center bg-white sm:items-center sm:bg-paper sm:p-6">
      <div className="flex w-full flex-col bg-white pb-[env(safe-area-inset-bottom)] sm:min-h-[600px] sm:max-w-[420px] sm:rounded-xl sm:border sm:border-line">
        {children}
      </div>
    </main>
  );
}

export function ReviewPage() {
  const { code = '' } = useParams();
  return <GuestReview key={code} code={code} />;
}

function GuestReview({ code }: { code: string }) {
  const path = `/api/public/r/${encodeURIComponent(code)}`;
  const [shop, setShop] = useState<PublicReview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planBlock, setPlanBlock] = useState<GuestPlanBlockReason | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState<Step>('rate');
  const [stars, setStars] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<string[]>([]);
  const [draftedFrom, setDraftedFrom] = useState('');
  const [active, setActive] = useState(0);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(MAX_GENERATIONS);
  const [priorDrafts, setPriorDrafts] = useState<string[]>([]);
  const [copying, setCopying] = useState(false);
  const [message, setMessage] = useState('');
  const [messageError, setMessageError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const leaving = useRef(false);

  useEffect(() => {
    let cancelled = false;
    api<PublicReview>(path, { auth: false }).then(
      (data) => !cancelled && setShop(data),
      (err) => {
        if (cancelled) return;
        setPlanBlock(guestPlanBlockFromApiError(err));
        setError(errorMessage(err, 'Check your connection and try again.'));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [path, attempt]);

  useEffect(() => {
    document.getElementById('guest-heading')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);

  const unsent = (step === 'private' && message.trim() !== '') || step === 'draft';
  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!leaving.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsent]);

  if (planBlock) return <div className="merchant-theme"><GuestPlanBlocked reason={planBlock} detail={error} /></div>;
  if (!shop) {
    return (
      <GuestShell>
        <GuestBrand />
        <div className="m-auto p-4">
          {error ? (
            <ErrorState
              title="This review page didn’t load"
              description={error}
              onRetry={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}
            />
          ) : (
            <p role="status" className="flex items-center gap-2 text-muted">
              <LoaderCircle aria-hidden size={18} className="motion-safe:animate-spin" /> Loading…
            </p>
          )}
        </div>
        <GuestFooter />
      </GuestShell>
    );
  }

  const questions = shop.reviewQuestions?.length ? shop.reviewQuestions : DEFAULT_REVIEW_QUESTIONS;
  const hasGoogle = Boolean(shop.googleReviewUrl);
  const draftText = drafts[active] ?? '';
  const answersKey = JSON.stringify([stars, answers]);
  const reuseDraft = drafts.length > 0 && (answersKey === draftedFrom || !remaining);

  function record(type: 'star' | 'private' | 'google_open', rating: number, text?: string) {
    return api(`${path}/events`, {
      method: 'POST',
      auth: false,
      keepalive: type !== 'private',
      body: { type, stars: rating, message: text },
    });
  }

  function go(next: Step) {
    setDraftError(null);
    setMessageError(null);
    setStep(next);
  }

  function rate(value: number) {
    if (value !== stars) {
      setStars(value);
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(12);
      void record('star', value).catch(() => undefined);
    }
    go(hasGoogle ? 'questions' : 'private');
  }

  async function generateDraft() {
    const filled = questions
      .map((question, i) => ({ question, answer: answers[i]?.trim() ?? '' }))
      .filter((row) => row.answer.length >= 2);
    if (!filled.length) {
      setDraftError('Answer at least one question to get a draft.');
      return;
    }
    const fallback: Step = drafts.length ? 'draft' : 'questions';
    go('generating');
    try {
      const data = await api<{ suggestions: string[]; generationsRemaining: number }>(`${path}/suggestions`, {
        method: 'POST',
        auth: false,
        body: { stars, answers: filled, frameSessionId: frameSessionIdForCode(code), excludeDrafts: priorDrafts },
      });
      const list = data.suggestions.slice(0, 2);
      if (!list.length) throw new Error('No drafts');
      setPriorDrafts((prev) => [...prev, ...list]);
      setRemaining(data.generationsRemaining ?? Math.max(0, remaining - 1));
      setDrafts(list);
      setDraftedFrom(answersKey);
      setActive(0);
      setStep('draft');
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setRemaining(0);
      setDraftError(errorMessage(err, 'Couldn’t draft your review. Try again, or write it yourself on Google.'));
      setStep(fallback);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const text = message.trim();
    if (text.length < 3) {
      setMessageError('Write a few words about your experience.');
      return;
    }
    setSending(true);
    setMessageError(null);
    try {
      await record('private', stars, text);
      setMessage('');
      setStep('thank-you');
    } catch (err) {
      setMessageError(errorMessage(err, 'Couldn’t send your message. Please try again.'));
    } finally {
      setSending(false);
    }
  }

  function openGoogle() {
    if (!shop?.googleReviewUrl) return;
    void record('google_open', stars).catch(() => undefined);
    leaving.current = true;
    window.location.assign(shop.googleReviewUrl);
  }

  async function copyAndOpen() {
    setCopying(true);
    setDraftError(null);
    try {
      await navigator.clipboard.writeText(draftText.trim());
      openGoogle();
    } catch {
      setDraftError('Couldn’t copy. Copy the text yourself, then open Google below.');
      document.querySelector<HTMLTextAreaElement>('#review-text')?.select();
    } finally {
      setCopying(false);
    }
  }

  const body = 'flex flex-1 flex-col gap-4 p-4';
  const actions = 'mt-auto flex flex-col gap-3 pt-2';

  return (
    <GuestShell>
      {step === 'rate' && <GuestRating name={shop.name} address={shop.address} value={stars} onRate={rate} />}

      {step === 'questions' && (
        <GuestQuestions
          header={<GuestStepHeader stars={stars} onBack={() => go('rate')} />}
          questions={questions}
          answers={answers}
          onAnswer={(i, value) => {
            const next = [...answers];
            next[i] = value;
            setAnswers(next);
            setDraftError(null);
          }}
          error={draftError}
          draftLabel={reuseDraft ? 'Back to my draft' : 'Draft my review'}
          draftDisabled={!reuseDraft && !remaining}
          onDraft={() => (reuseDraft ? go('draft') : void generateDraft())}
          onGoogle={openGoogle}
          onPrivate={() => go('private')}
        />
      )}

      {step === 'generating' && (
        <div role="status" className="m-auto flex flex-col items-center gap-3 p-6 text-center">
          <LoaderCircle aria-hidden size={28} className="text-brand motion-safe:animate-spin" />
          <GuestHeading>Drafting your review…</GuestHeading>
          <p className="text-muted">We’re only using what you wrote.</p>
        </div>
      )}

      {step === 'draft' && (
        <section className={body}>
          <GuestStepHeader stars={stars} onBack={() => go('questions')} disabled={copying} />
          <div>
            <GuestHeading>Make it yours</GuestHeading>
            <p className="mt-1 text-muted">Edit your review here. Then paste it on Google, choose your stars and post it.</p>
          </div>
          {drafts.length > 1 && (
            <Segmented
              aria-label="Draft version"
              className="w-full"
              value={String(active)}
              onChange={(id) => setActive(Number(id))}
              options={drafts.map((_, i) => ({ id: String(i), label: `Draft ${i + 1}` }))}
            />
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="review-text" className={guestLabel}>Your review</label>
            <textarea
              id="review-text"
              rows={7}
              value={draftText}
              onChange={(e) => setDrafts(drafts.map((text, i) => (i === active ? e.target.value : text)))}
              className={guestTextarea}
            />
          </div>
          {remaining > 0 && (
            <Button variant="link" className="self-start" onClick={() => void generateDraft()}>
              <RefreshCw aria-hidden /> Try new wording
            </Button>
          )}
          {draftError && <Alert variant="error">{draftError}</Alert>}
          <div className={actions}>
            <Button className={ACTION} disabled={!draftText.trim()} loading={copying} onClick={() => void copyAndOpen()}>
              {!copying && <Copy aria-hidden />} Copy and open Google
            </Button>
            <Button variant="secondary" className={ACTION} onClick={openGoogle}>Open Google without copying</Button>
            <Button variant="ghost" className={ACTION} onClick={() => go('private')}>Message privately</Button>
          </div>
        </section>
      )}

      {step === 'private' && (
        <form noValidate className={body} onSubmit={sendMessage}>
          <GuestStepHeader stars={stars} onBack={() => go(hasGoogle ? 'questions' : 'rate')} disabled={sending} />
          <div>
            <GuestHeading>Message privately</GuestHeading>
            <p className="mt-1 text-muted [overflow-wrap:anywhere]">Only {shop.name} will see this message.</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="private-message" className={guestLabel}>Your message</label>
            <textarea
              id="private-message"
              rows={6}
              maxLength={2000}
              placeholder="Tell us what went well or what we could improve"
              value={message}
              aria-invalid={Boolean(messageError) || undefined}
              onChange={(e) => {
                setMessage(e.target.value);
                setMessageError(null);
              }}
              className={guestTextarea}
            />
          </div>
          <p className="flex items-center gap-2 text-[13px]/[19px] text-muted">
            <ShieldCheck aria-hidden size={16} /> Your message is anonymous.
          </p>
          {messageError && <Alert variant="error">{messageError}</Alert>}
          <div className={actions}>
            <Button type="submit" className={ACTION} loading={sending}>{sending ? 'Sending…' : 'Send message'}</Button>
            {hasGoogle && (
              <Button variant="secondary" className={ACTION} disabled={sending} onClick={openGoogle}>Write a review on Google</Button>
            )}
          </div>
        </form>
      )}

      {step === 'thank-you' && (
        <>
          <GuestBrand />
          <div role="status" className="flex flex-1 flex-col items-center justify-center gap-2.5 p-4 text-center">
            <span aria-hidden className="grid size-11 place-items-center rounded-lg bg-green-50 text-green-700"><CircleCheck size={22} /></span>
            <GuestHeading>Thank you!</GuestHeading>
            <p className="text-muted [overflow-wrap:anywhere]">Your message was sent privately to {shop.name}.</p>
            {hasGoogle && (
              <Button variant="secondary" className={`${ACTION} mt-4`} onClick={openGoogle}>Write a review on Google</Button>
            )}
          </div>
          <GuestFooter />
        </>
      )}
    </GuestShell>
  );
}
