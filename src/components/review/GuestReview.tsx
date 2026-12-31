import { useId, useState, type ReactNode } from 'react';
import { ArrowLeft, Sparkles, Star } from 'lucide-react';
import { cn } from '../../lib/cn';
import { BrandMark } from '../BrandMark';
import { Alert, Button, IconButton, StatusPill } from '../ui';

const RATINGS = ['', 'Terrible', 'Poor', 'Okay', 'Very good', 'Excellent'];
const STARS = [1, 2, 3, 4, 5];

function StarIcon({ filled, size }: { filled: boolean; size: number }) {
  return (
    <Star
      aria-hidden
      size={size}
      className={filled ? 'fill-gold text-gold' : 'fill-transparent text-(--color-toggle-off)'}
    />
  );
}

export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  return (
    <span role="img" aria-label={`${value} of 5 stars`} className="inline-flex shrink-0 gap-1">
      {STARS.map((n) => <StarIcon key={n} filled={n <= value} size={size} />)}
    </span>
  );
}

/** The logo file has wide transparent margins; trim them so it lines up with the content. */
export function GuestBrand({ compact }: { compact?: boolean }) {
  return (
    <div className={cn('flex shrink-0 items-center justify-between gap-2', compact ? 'px-3.5 pt-3.5' : 'px-4 pt-4')}>
      <BrandMark className={compact ? '-my-1 -ml-1 h-[30px]! max-w-none!' : '-my-2 -ml-1.5 h-10! max-w-none!'} />
      <StatusPill variant="offer" label="Verified feedback" />
    </div>
  );
}

export function GuestFooter() {
  return <p className="shrink-0 border-t border-line p-3 text-center text-[11px]/4 text-muted">Powered by QuickReview</p>;
}

export function GuestRating({
  name,
  address,
  value,
  onRate,
  preview,
  compact,
}: {
  name: string;
  address?: string | null;
  value: number;
  onRate?: (stars: number) => void;
  preview?: boolean;
  compact?: boolean;
}) {
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;
  const Title = preview ? 'p' : 'h1';
  return (
    <>
      <GuestBrand compact={compact} />
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-4 text-center">
        <Title id={preview ? undefined : 'guest-heading'} tabIndex={preview ? undefined : -1} className="text-[19px]/7 font-semibold text-ink outline-none! [overflow-wrap:anywhere]">
          {name}
        </Title>
        {address ? <p className="-mt-1.5 max-w-xs text-xs/[17px] text-muted">{address}</p> : null}
        <p className="text-[13px]/[19px] text-muted">How was your experience with us today?</p>
        {onRate ? (
          <div role="group" aria-label="Star rating" className="-my-1.5 flex" onPointerLeave={() => setHovered(0)}>
            {STARS.map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} ${n === 1 ? 'star' : 'stars'}, ${RATINGS[n]}`}
                aria-pressed={value === n}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(n)}
                onClick={() => onRate(n)}
                className="grid size-11 cursor-pointer place-items-center rounded-lg"
              >
                <StarIcon filled={n <= shown} size={34} />
              </button>
            ))}
          </div>
        ) : (
          <Stars value={value} size={28} />
        )}
        {shown ? <StatusPill variant="pending" label={RATINGS[shown]} /> : null}
        <p className="text-xs/[17px] text-muted">Tap a star to share your review</p>
      </div>
      <GuestFooter />
    </>
  );
}

/** Header row for the steps after rating. */
export function GuestStepHeader({ stars, onBack, disabled }: { stars: number; onBack?: () => void; disabled?: boolean }) {
  return (
    <div className="-my-2 -ml-3 flex items-center gap-1">
      {onBack ? (
        <IconButton variant="ghost" aria-label="Back" disabled={disabled} onClick={onBack}>
          <ArrowLeft aria-hidden />
        </IconButton>
      ) : <span className="w-2" />}
      <Stars value={stars} size={18} />
      <span className="ml-1.5 text-[13px]/[19px] text-muted">{RATINGS[stars]}</span>
    </div>
  );
}

export function GuestHeading({ children }: { children: ReactNode }) {
  return <h1 id="guest-heading" tabIndex={-1} className="text-[19px]/7 font-semibold text-ink outline-none!">{children}</h1>;
}

export const guestLabel = 'text-sm/5 font-medium text-body';
export const guestTextarea = 'block w-full resize-y rounded-lg border border-(--color-control-border) bg-white px-3 py-2.5 text-base/6 text-ink placeholder:text-muted focus:outline-2! focus:outline-offset-0! focus:outline-brand!';

const OPTIONAL = /\s*\(optional\)\s*$/i;

export function GuestQuestions({
  questions,
  answers = [],
  onAnswer,
  onDraft,
  onGoogle,
  onPrivate,
  header,
  error,
  draftLabel = 'Draft my review',
  draftDisabled,
  preview,
}: {
  questions: string[];
  answers?: string[];
  onAnswer?: (index: number, value: string) => void;
  onDraft?: () => void;
  onGoogle?: () => void;
  onPrivate?: () => void;
  header: ReactNode;
  error?: string | null;
  draftLabel?: string;
  draftDisabled?: boolean;
  preview?: boolean;
}) {
  const id = useId();
  const button = preview ? 'w-full' : 'min-h-12! w-full text-[15px]!';
  return (
    <form
      inert={preview}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onDraft?.();
      }}
      className={cn('flex flex-1 flex-col', preview ? 'gap-3.5 p-4' : 'gap-4 p-4')}
    >
      {header}
      {preview ? <p className="text-[17px]/[25px] font-semibold">Tell us about your visit</p> : (
        <div>
          <GuestHeading>Tell us about your visit</GuestHeading>
          <p className="mt-1 text-muted">Answer any question in your own words for a draft, or go straight to Google.</p>
        </div>
      )}
      {questions.map((question, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-${i}`} className={cn(preview ? 'text-[13px]/[18px] font-medium text-body' : guestLabel, '[overflow-wrap:anywhere]')}>
            {question.replace(OPTIONAL, '')}
          </label>
          <textarea
            id={`${id}-${i}`}
            rows={preview ? (i === 0 ? 2 : 1) : 2}
            maxLength={500}
            value={answers[i] ?? ''}
            readOnly={preview}
            onChange={(e) => onAnswer?.(i, e.target.value)}
            className={preview ? 'block w-full resize-none rounded-lg border border-(--color-control-border) bg-white px-3 py-2.5 text-sm/5 placeholder:text-muted' : `${guestTextarea} scroll-mb-56`}
          />
        </div>
      ))}
      {error ? <Alert variant="error">{error}</Alert> : null}
      <div className={cn('mt-auto flex flex-col', preview ? 'gap-3.5' : 'gap-3 pt-2 [@media(width<640px)_and_(height>=640px)]:sticky [@media(width<640px)_and_(height>=640px)]:bottom-0 max-sm:-mx-4 max-sm:-mb-4 max-sm:bg-white max-sm:px-4 max-sm:pb-3')}>
        <Button type="submit" disabled={draftDisabled} className={button}>
          <Sparkles aria-hidden />
          {draftLabel}
        </Button>
        <Button variant="secondary" onClick={onGoogle} className={button}>Write it myself on Google</Button>
        <Button variant="ghost" onClick={onPrivate} className={button}>Message privately</Button>
      </div>
    </form>
  );
}
