import { Check, Gift } from 'lucide-react';
import { cn } from '../../lib/cn';

/** Always seven consecutive visit numbers in a sliding window. */
export const REVISIT_VISITS_PER_CARD = 7;

type Props = {
  totalVisits: number;
  size?: 'sm' | 'md';
  /** Visit number of the next reward; ends the row with a gift. */
  target?: number;
  /** Caps how many visits are shown. */
  max?: number;
};

export function RevisitVisitStampGrid({ totalVisits, size = 'md', target, max = REVISIT_VISITS_PER_CARD }: Props) {
  const count = target ? Math.min(target, max) : max;
  // e.g. 10 visits → show 7–13 (7,8,9,10 stamped; 11,12,13 open).
  const sliding = Math.max(1, totalVisits - (max > 5 ? 3 : 2));
  const start = target ? Math.min(target - count + 1, sliding) : sliding;
  const sm = size === 'sm';

  return (
    <div
      role="img"
      aria-label={target ? `${totalVisits} of ${target} visits` : `${totalVisits} ${totalVisits === 1 ? 'visit' : 'visits'} completed`}
      className={cn('flex items-center justify-center', sm ? 'gap-1.5' : 'gap-2')}
    >
      {Array.from({ length: count }, (_, i) => {
        const n = start + i;
        const done = n <= totalVisits;
        return (
          <span
            key={n}
            className={cn(
              'flex aspect-square min-w-0 items-center justify-center rounded-full border',
              sm ? 'w-8 [&>svg]:size-[15px]' : 'w-10 [&>svg]:size-[18px]',
              done ? 'border-brand bg-brand text-white' : 'border-[var(--color-control-border,#D0D5DD)] bg-white',
              !done && (n === target ? 'text-muted' : 'text-[var(--color-control-border,#D0D5DD)]'),
            )}
          >
            {n === target && !done ? <Gift aria-hidden /> : <Check aria-hidden />}
          </span>
        );
      })}
    </div>
  );
}
