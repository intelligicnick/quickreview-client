import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  MapPin,
  CheckCircle2,
  Loader2,
  MessageSquareLock,
  Sparkles,
  Star,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import {
  GuestPlanBlocked,
  guestPlanBlockFromApiError,
  type GuestPlanBlockReason,
} from '../../components/GuestPlanBlocked';
import { BrandMark } from '../../components/BrandMark';
import './ReviewPage.css';
import { normalizeIndianPhoneInput } from '../../lib/format-phone';

type PublicReview = {
  code: string;
  name: string;
  address: string | null;
  category: string | null;
  googlePlaceId: string | null;
  googleReviewUrl: string | null;
  reviewQuestions: string[];
  answerOptionsPerQuestion?: string[][];
  askUnhappyPhone?: boolean;
};

type Step = 'rate' | 'questions' | 'private' | 'generating' | 'draft' | 'thank-you';

type DraftAnswer = { question: string; answer: string };

const RATING_OPTIONS: Record<number, { label: string; emoji: string }> = {
  1: { label: 'Terrible', emoji: '😢' },
  2: { label: 'Poor', emoji: '🙁' },
  3: { label: 'Okay', emoji: '😐' },
  4: { label: 'Good', emoji: '😄' },
  5: { label: 'Excellent', emoji: '🤩' },
};

const GENERATING_MESSAGES = [
  'Turning your answers into a Google review you can edit…',
  'Reviews like yours help other customers make wise decisions.',
  'Your feedback shines a light for people discovering this place.',
  'Honest voices like yours help great businesses get noticed.',
];

const DEFAULT_REVIEW_QUESTIONS = [
  'What did we do well for you?',
  'What mattered most about your experience? (optional)',
  'Who would you recommend us to? (optional)',
];

const DEFAULT_ANSWER_OPTIONS_BY_QUESTION = [
  ['Clear communication', 'Quality work', 'Friendly team'],
  ['On time', 'Fair pricing', 'Easy process'],
  ['Friends & family', 'Colleagues', 'Anyone nearby'],
];

const MAX_FRAME_GENERATIONS = 2;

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

function buildDraftAnswers(questions: string[], answers: string[]): DraftAnswer[] {
  return questions
    .map((question, index) => ({ question, answer: answers[index]?.trim() ?? '' }))
    .filter((row) => row.answer.length >= 2);
}

export function ReviewPage() {
  const { code = '' } = useParams();
  return <GuestReview key={code} code={code} />;
}

function GuestReview({ code }: { code: string }) {
  const [index, setIndex] = useState(0);
  const [shop, setShop] = useState<PublicReview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planBlock, setPlanBlock] = useState<GuestPlanBlockReason | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<Step>('rate');
  const [hovered, setHovered] = useState(0);
  const [selected, setSelected] = useState(0);
  const [questionAnswers, setQuestionAnswers] = useState<string[]>([]);
  const [draftVersions, setDraftVersions] = useState<string[]>([]);
  const [activeWording, setActiveWording] = useState(0);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [messageIndex, setMessageIndex] = useState(0);
  const [privateFeedbackText, setPrivateFeedbackText] = useState('');
  const [privateGuestPhone, setPrivateGuestPhone] = useState('');
  const [privateFeedbackError, setPrivateFeedbackError] = useState<string | null>(null);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [generationsRemaining, setGenerationsRemaining] = useState(MAX_FRAME_GENERATIONS);
  const [priorDraftTexts, setPriorDraftTexts] = useState<string[]>([]);
  const [copyLaunching, setCopyLaunching] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      setPlanBlock(null);
      try {
        const data = await api<PublicReview>(`/api/public/r/${encodeURIComponent(code)}`, { auth: false });
        if (!cancelled) setShop(data);
      } catch (err) {
        if (!cancelled) {
          const block = guestPlanBlockFromApiError(err);
          if (block) {
            setPlanBlock(block);
            setError(err instanceof ApiError ? err.message : 'This review page is not available');
          } else {
            setError(err instanceof ApiError ? err.message : 'This review link is not available');
          }
          setShop(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  useEffect(() => {
    if (step !== 'generating') return;
    setMessageIndex(0);
    const id = window.setInterval(() => {
      setMessageIndex((current) => (current + 1) % GENERATING_MESSAGES.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [step]);

  async function record(
    type: 'star' | 'private' | 'google_open',
    payload: { stars: number; message?: string; guestPhone?: string },
  ) {
    await api(`/api/public/r/${encodeURIComponent(code)}/events`, {
      method: 'POST',
      auth: false,
      keepalive: type !== 'private',
      body: { type, ...payload },
    });
  }

  const activeQuestions = shop?.reviewQuestions?.length ? shop.reviewQuestions : DEFAULT_REVIEW_QUESTIONS;

  function chipsForQuestion(index: number): string[] {
    const fromApi = shop?.answerOptionsPerQuestion?.[index];
    if (fromApi?.length) return fromApi;
    const fallback =
      DEFAULT_ANSWER_OPTIONS_BY_QUESTION[index] ??
      DEFAULT_ANSWER_OPTIONS_BY_QUESTION[index % DEFAULT_ANSWER_OPTIONS_BY_QUESTION.length];
    return [...fallback];
  }

  async function generateDraft(starRating: number) {
    if (!shop) return;
    const answers = buildDraftAnswers(activeQuestions, questionAnswers);
    if (!answers.length) {
      setDraftError('Please answer at least one question.');
      return;
    }
    setStep('generating');
    setDraftError(null);

    try {
      const data = await api<{ suggestions: string[]; generationsRemaining: number }>(
        `/api/public/r/${encodeURIComponent(code)}/suggestions`,
        {
          method: 'POST',
          auth: false,
          body: {
            stars: starRating,
            answers,
            frameSessionId: frameSessionIdForCode(code),
            excludeDrafts: priorDraftTexts,
          },
        },
      );
      const list = data.suggestions.slice(0, 2);
      if (!list.length) {
        setDraftError('Could not generate your review. Please try again.');
        setStep(draftVersions.length ? 'draft' : 'questions');
        return;
      }
      setPriorDraftTexts((prev) => [...prev, ...list]);
      setGenerationsRemaining(
        typeof data.generationsRemaining === 'number'
          ? data.generationsRemaining
          : Math.max(0, generationsRemaining - 1),
      );
      setActiveWording(0);
      setDraftVersions(list);
      setStep('draft');
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setGenerationsRemaining(0);
        setDraftError(err.message || 'You can frame your review up to 2 times.');
        if (draftVersions.length) {
          setStep('draft');
          return;
        }
      }
      setDraftError(err instanceof Error ? err.message : 'Could not generate your review.');
      setStep(draftVersions.length ? 'draft' : 'questions');
    }
  }

  function handleSelectRating(value: number) {
    if (!shop || step !== 'rate') return;
    setHovered(0);
    if (selected === value) return;
    setSelected(value);
    setDraftVersions([]);
    setDraftError(null);
    setIndex(0);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(12);
    void record('star', { stars: value }).catch(() => undefined);
  }

  async function handleSubmitPrivateFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!shop || !selected || submittingFeedback) return;
    const trimmed = privateFeedbackText.trim();
    if (trimmed.length < 3) {
      setPrivateFeedbackError('Please share a few words about your experience.');
      return;
    }
    if (privateGuestPhone && !/^(91)?[0-9]{10}$/.test(privateGuestPhone)) {
      setPrivateFeedbackError('Enter a 10-digit mobile number or leave it blank.');
      return;
    }
    setSubmittingFeedback(true);
    setPrivateFeedbackError(null);
    const guestPhone = shop.askUnhappyPhone !== false && privateGuestPhone ? privateGuestPhone : undefined;
    try {
      await record('private', { stars: selected, message: trimmed, guestPhone });
      setStep('thank-you');
    } catch (err) {
      setPrivateFeedbackError(
        err instanceof ApiError ? err.message : 'Could not send your feedback. Please try again.',
      );
    } finally {
      setSubmittingFeedback(false);
    }
  }

  async function handleCopyAndOpenGoogle() {
    if (!shop || !draftText.trim() || copyLaunching) return;
    const text = draftText.trim();
    setCopyLaunching(true);
    setDraftError(null);
    try {
      await navigator.clipboard.writeText(text);
      openGoogle();
    } catch {
      setDraftError('Copy the text manually, then open Google below.');
      document.querySelector<HTMLTextAreaElement>('#review-text')?.select();
    } finally {
      setCopyLaunching(false);
    }
  }

  function openGoogle() {
    if (!shop?.googleReviewUrl) return;
    void record('google_open', { stars: selected }).catch(() => undefined);
    window.location.assign(shop.googleReviewUrl);
  }

  function parsedAnswerOptions(value: string): string[] {
    return value
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
  }

  function isAnswerOptionSelected(value: string, option: string): boolean {
    const key = option.toLowerCase();
    return parsedAnswerOptions(value).some((part) => part.toLowerCase() === key);
  }

  function toggleAnswerOption(questionIndex: number, option: string) {
    const next = [...questionAnswers];
    const parts = parsedAnswerOptions(next[questionIndex] ?? '');
    const key = option.toLowerCase();
    const existing = parts.findIndex((part) => part.toLowerCase() === key);
    if (existing >= 0) parts.splice(existing, 1);
    else parts.push(option);
    next[questionIndex] = parts.join(', ');
    if (next[questionIndex].length > 500) {
      setDraftError('Keep your answer within 500 characters.');
      return;
    }
    setQuestionAnswers(next);
    if (draftError) setDraftError(null);
  }

  const draftText = draftVersions[activeWording] ?? '';

  const activeRating = hovered || selected;
  const reaction = RATING_OPTIONS[activeRating];
  const answer = questionAnswers[index] ?? '';
  const last = index === activeQuestions.length - 1;
  const home = step === 'rate';

  useEffect(() => {
    document.getElementById('guest-heading')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step, index]);

  function back() {
    setDraftError(null);
    setPrivateFeedbackError(null);
    if (step === 'questions' && index > 0) setIndex(index - 1);
    else setStep('rate');
  }

  if (planBlock) return <GuestPlanBlocked reason={planBlock} detail={error} />;
  if (loading || !shop)
    return (
      <main id="main-content" tabIndex={-1} className="guest-review">
        <p role="status" className="m-auto text-center">
          {loading ? 'Loading…' : error}
        </p>
      </main>
    );

  const initials = shop.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('');
  const canGoBack = step === 'questions' || step === 'draft' || step === 'private';
  return (
    <main id="main-content" tabIndex={-1} className="guest-review">
      <article className="guest-card">
        {home ? (
          <header className="text-center">
            <svg className="guest-sky" viewBox="0 0 440 112" preserveAspectRatio="xMidYMid slice" aria-hidden>
              <circle cx="329" cy="52" r="33" fill="#ffdb89" />
              <path fill="#a3c6ff" d="M0 53Q48 24 115 64T265 76T440 28V112H0Z" />
              <path fill="#588af9" d="M0 77Q67 48 156 83T315 80T440 56V112H0Z" />
              <path fill="#2854d8" d="M0 67Q58 70 128 100T308 95T440 80V112H0Z" />
              <path
                fill="white"
                d="M84 17l3 9 9 3-9 3-3 9-3-9-9-3 9-3ZM260 30l2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM150 41l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"
              />
            </svg>
            <div className="guest-avatar" aria-hidden>
              {initials}
            </div>
            <h1 className="mt-3 px-5 font-display text-2xl font-bold">{shop.name}</h1>
            {shop.address && (
              <p className="mx-auto mt-1 max-w-sm px-6 text-sm text-slate-600">
                <MapPin size={14} className="mr-1 inline" />
                {shop.address}
              </p>
            )}
          </header>
        ) : (
          <header className="flex items-center gap-2 border-b border-slate-100 p-4">
            {canGoBack && (
              <button
                aria-label="Back"
                disabled={submittingFeedback || copyLaunching}
                onClick={back}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-slate-100"
              >
                <ArrowLeft size={19} />
              </button>
            )}
            <span className="min-w-0 flex-1 truncate font-bold">{shop.name}</span>
            <span className="flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 font-bold">
              {selected}
              <Star size={16} fill="#ffbf26" color="#ee9800" />
            </span>
          </header>
        )}

        {home && (
          <section className="guest-body text-center">
            <h2 id="guest-heading" tabIndex={-1}>
              How was your experience?
            </h2>
            <div
              className="guest-stars"
              role="group"
              aria-label="Star rating"
              onMouseLeave={() => setHovered(0)}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  aria-label={n + (n === 1 ? ' star' : ' stars') + ' — ' + RATING_OPTIONS[n].label}
                  aria-pressed={selected === n}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') setHovered(n);
                  }}
                  onClick={() => handleSelectRating(n)}
                >
                  <Star className={n <= activeRating ? 'lit' : ''} strokeWidth={1.5} fill="currentColor" />
                </button>
              ))}
            </div>
            <div aria-live="polite" className="grid h-10 place-items-center text-sm text-slate-600">
              {reaction ? (
                <span key={activeRating} className="guest-reaction">
                  <span aria-hidden>{reaction.emoji}</span> {reaction.label}
                </span>
              ) : (
                'Tap a star to rate your visit'
              )}
            </div>
            <div className="guest-actions mt-4">
              {shop.googleReviewUrl && (
                <button className="guest-btn primary" disabled={!selected} onClick={openGoogle}>
                  Review on Google <ArrowUpRight size={18} />
                </button>
              )}
              <button
                className={shop.googleReviewUrl ? 'guest-btn' : 'guest-btn primary'}
                disabled={!selected}
                onClick={() => setStep('private')}
              >
                <MessageSquareLock size={18} /> Send private feedback
              </button>
              {shop.googleReviewUrl && selected >= 4 && (
                <button
                  className="guest-link"
                  onClick={() => setStep(draftVersions.length ? 'draft' : 'questions')}
                >
                  <Sparkles size={16} />{' '}
                  {draftVersions.length ? 'Return to my draft' : 'Help me write a review'}
                </button>
              )}
            </div>
          </section>
        )}

        {step === 'private' && (
          <form className="guest-body" onSubmit={handleSubmitPrivateFeedback}>
            <h2 id="guest-heading" tabIndex={-1}>
              Private feedback
            </h2>
            <p className="guest-note">Only {shop.name} will receive this message.</p>
            <label className="guest-label">
              How was your visit?
              <textarea
                required
                maxLength={2000}
                rows={5}
                placeholder="Share what stood out or what we could improve…"
                value={privateFeedbackText}
                onChange={(e) => {
                  setPrivateFeedbackText(e.target.value);
                  setPrivateFeedbackError(null);
                }}
              />
            </label>
            {shop.askUnhappyPhone !== false && (
              <label className="guest-label">
                Mobile number (optional)
                <input
                  type="tel"
                  autoComplete="tel"
                  placeholder="For a call back"
                  value={privateGuestPhone}
                  onChange={(e) => {
                    setPrivateGuestPhone(normalizeIndianPhoneInput(e.target.value));
                    setPrivateFeedbackError(null);
                  }}
                />
              </label>
            )}
            {privateFeedbackError && <p role="alert">{privateFeedbackError}</p>}
            <div className="guest-actions mt-5">
              <button className="guest-btn primary" disabled={submittingFeedback}>
                {submittingFeedback ? 'Sending…' : 'Send feedback'} <ArrowRight size={18} />
              </button>
            </div>
          </form>
        )}

        {step === 'questions' && (
          <section className="guest-body">
            <p className="mb-3 text-sm font-bold text-blue-700">
              Question {index + 1} of {activeQuestions.length}
            </p>
            <h2 id="guest-heading" tabIndex={-1}>
              {activeQuestions[index]}
            </h2>
            <p className="guest-note">Choose any that fit or write your own answer.</p>
            <div className="my-4 flex flex-wrap gap-2">
              {chipsForQuestion(index).map((option) => {
                const checked = isAnswerOptionSelected(answer, option);
                return (
                  <button
                    className="guest-chip"
                    key={option}
                    aria-pressed={checked}
                    onClick={() => toggleAnswerOption(index, option)}
                  >
                    {checked && <Check size={15} />}
                    {option}
                  </button>
                );
              })}
            </div>
            <textarea
              aria-label="Your answer"
              rows={3}
              placeholder="Add details…"
              maxLength={500}
              value={answer}
              onChange={(e) => {
                const next = [...questionAnswers];
                next[index] = e.target.value;
                setQuestionAnswers(next);
                setDraftError(null);
              }}
            />
            {draftError && <p role="alert">{draftError}</p>}
            <div className="guest-actions mt-5">
              <button
                className="guest-btn primary"
                disabled={last && !generationsRemaining}
                onClick={() => {
                  if (last) void generateDraft(selected);
                  else {
                    setDraftError(null);
                    setIndex(index + 1);
                  }
                }}
              >
                {last ? (
                  <>
                    <Sparkles size={17} /> Create my draft
                  </>
                ) : (
                  <>
                    {answer.trim() ? 'Next' : 'Skip'} <ArrowRight size={17} />
                  </>
                )}
              </button>
              <button className="guest-link" onClick={openGoogle}>
                Write directly on Google <ArrowUpRight size={15} />
              </button>
            </div>
          </section>
        )}

        {step === 'generating' && (
          <section className="guest-body py-16 text-center" role="status">
            <Loader2 className="mx-auto mb-4 motion-safe:animate-spin text-blue-600" />
            <h2 id="guest-heading" tabIndex={-1}>
              Writing your draft…
            </h2>
            <p className="guest-note">{GENERATING_MESSAGES[messageIndex]}</p>
          </section>
        )}

        {step === 'draft' && (
          <section className="guest-body">
            <h2 id="guest-heading" tabIndex={-1}>
              Make it yours
            </h2>
            <p className="guest-note">
              Edit your review here, then paste it on Google and choose your stars before posting.
            </p>
            <div className="my-3 flex gap-2">
              {draftVersions.map((_, i) => (
                <button
                  className="guest-chip"
                  key={i}
                  aria-pressed={activeWording === i}
                  onClick={() => setActiveWording(i)}
                >
                  Draft {i + 1}
                </button>
              ))}
            </div>
            <textarea
              id="review-text"
              aria-label="Edit your review"
              rows={7}
              value={draftText}
              onChange={(e) =>
                setDraftVersions(
                  draftVersions.map((text, i) => (i === activeWording ? e.target.value : text)),
                )
              }
            />
            {generationsRemaining > 0 && (
              <button className="guest-link" onClick={() => void generateDraft(selected)}>
                <Sparkles size={16} /> Replace drafts with new versions
              </button>
            )}
            {draftError && <p role="alert">{draftError}</p>}
            <div className="guest-actions mt-4">
              <button
                className="guest-btn primary"
                disabled={!draftText.trim() || copyLaunching}
                onClick={handleCopyAndOpenGoogle}
              >
                Copy &amp; open Google <ArrowUpRight size={17} />
              </button>
              <button className="guest-link" onClick={openGoogle}>
                Open Google without copying
              </button>
            </div>
          </section>
        )}

        {step === 'thank-you' && (
          <section className="guest-body text-center" role="status">
            <CheckCircle2 className="mx-auto mb-4 text-emerald-600" size={48} />
            <h2 id="guest-heading" tabIndex={-1}>
              Thank you!
            </h2>
            <p className="guest-note">Your feedback was sent privately to {shop.name}.</p>
            {shop.googleReviewUrl && (
              <button className="guest-link mt-4" onClick={openGoogle}>
                Review on Google <ArrowUpRight size={16} />
              </button>
            )}
          </section>
        )}
        <footer className="flex items-center justify-center gap-2 border-t border-slate-100 py-4 text-xs text-slate-500">
          Powered by <BrandMark className="!h-6" />
        </footer>
      </article>
    </main>
  );
}
