import { cn } from '../../lib/cn';

type Props = {
  label: string;
  value: string | number;
  hint?: string;
  compact?: boolean;
};

export function StatPill({ label, value, hint, compact }: Props) {
  return (
    <div
      className={cn(
        'border border-line bg-white',
        compact ? 'rounded-xl p-2.5 shadow-none' : 'rounded-2xl p-4 shadow-sm shadow-slate-200/40',
      )}
    >
      <p className={cn('font-medium uppercase tracking-wide text-muted', compact ? 'text-[10px]' : 'text-xs')}>
        {label}
      </p>
      <p className={cn('font-display font-bold text-ink', compact ? 'mt-0.5 text-lg' : 'mt-1 text-xl sm:text-2xl')}>
        {value}
      </p>
      {hint ? <p className={cn('text-muted', compact ? 'mt-0.5 text-[10px]' : 'mt-1 text-xs')}>{hint}</p> : null}
    </div>
  );
}