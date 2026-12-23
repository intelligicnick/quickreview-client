import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function StatTile({
  label,
  value,
  helper,
  accentClassName,
  onClick,
  compact = false,
  className,
}: {
  label: string;
  value: ReactNode;
  helper?: ReactNode;
  accentClassName?: string;
  onClick?: () => void;
  compact?: boolean;
  className?: string;
}) {
  const inner = (
    <>
      <p className={cn('font-semibold uppercase tracking-wide text-muted', compact ? 'text-[10px]' : 'text-xs')}>
        {label}
      </p>
      <p
        className={cn(
          'font-display font-semibold leading-none tabular-nums',
          compact ? 'mt-1 text-xl' : 'mt-2 text-[34px]',
          accentClassName,
        )}
      >
        {value}
      </p>
      {helper ? <p className={cn('text-muted', compact ? 'mt-1 line-clamp-2 text-[10px] leading-snug' : 'mt-1.5 text-xs')}>{helper}</p> : null}
    </>
  );

  const shell = compact ? 'rounded-xl border border-line bg-white p-2.5' : 'rounded-2xl border border-line bg-white p-4';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn('w-full text-left hover:border-brand/30', shell, className)}
      >
        {inner}
      </button>
    );
  }

  return <div className={cn(shell, className)}>{inner}</div>;
}
