import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

const tones = {
  blue: 'bg-[var(--color-tile-blue,#EAF1FF)] text-brand',
  green: 'bg-[var(--color-tile-green,#E7F8EF)] text-green-700',
  amber: 'bg-[var(--color-tile-amber,#FFF6E0)] text-amber-800',
  purple: 'bg-[var(--color-tile-purple,#F1ECFE)] text-[var(--color-tile-purple-text,#6D3FD4)]',
};
type Tone = keyof typeof tones;

const cycle = cn(
  tones.blue,
  'nth-[4n+2]:bg-[var(--color-tile-green,#E7F8EF)] nth-[4n+2]:text-green-700',
  'nth-[4n+3]:bg-[var(--color-tile-amber,#FFF6E0)] nth-[4n+3]:text-amber-800',
  'nth-[4n]:bg-[var(--color-tile-purple,#F1ECFE)] nth-[4n]:text-[var(--color-tile-purple-text,#6D3FD4)]',
);

// Older callers pass a text colour; carry its meaning over to the tile tint.
function toneFromAccent(accent = ''): Tone | undefined {
  if (/green|emerald/.test(accent)) return 'green';
  if (/orange|amber|yellow/.test(accent)) return 'amber';
  if (/brand|blue/.test(accent)) return 'blue';
  if (/purple|violet/.test(accent)) return 'purple';
  return undefined;
}

export function StatTile({
  label,
  icon,
  value,
  helper,
  accentClassName,
  onClick,
  compact = false,
  tone,
  className,
}: {
  label: string;
  icon?: ReactNode;
  value: ReactNode;
  helper?: ReactNode;
  accentClassName?: string;
  onClick?: () => void;
  compact?: boolean;
  /** Defaults to the legacy accent, then cycles by position among siblings. */
  tone?: Tone;
  className?: string;
}) {
  const accentTone = toneFromAccent(accentClassName);
  const resolved = tone ?? accentTone;
  const alert = !resolved && /red/.test(accentClassName ?? '');
  const inner = (
    <>
      {icon && <span className="flex shrink-0 [&>svg]:size-[22px]" aria-hidden>{icon}</span>}
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className={cn('block text-lg/[22px] font-bold tabular-nums', alert ? 'text-red-700' : 'text-ink')}>
          {value}
        </span>{' '}
        <span className="block text-xs/4 font-medium text-body">{label}</span>
        {helper ? <>{' '}<span className="mt-0.5 block text-xs/4 text-body">{helper}</span></> : null}
      </span>
    </>
  );

  const shell = cn(
    'flex min-h-[60px] min-w-0 gap-3 rounded-xl',
    helper ? 'items-start' : 'items-center',
    compact ? 'px-3 py-2.5 md:px-4' : 'px-3.5 py-3 md:px-4 md:py-2.5',
    resolved ? tones[resolved] : alert ? 'bg-red-50 text-red-700' : cycle,
    className,
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn('w-full cursor-pointer text-left transition-shadow hover:inset-ring hover:inset-ring-current/40', shell)}
      >
        {inner}
      </button>
    );
  }

  return <div className={shell}>{inner}</div>;
}
