import { cn } from '../../lib/cn';

export function ProgressBar({
  value,
  max = 100,
  barClassName,
  className,
  'aria-label': ariaLabel,
}: {
  value: number;
  max?: number;
  barClassName?: string;
  className?: string;
  'aria-label'?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={max > 0 ? max : 100}
      aria-valuenow={max > 0 ? Math.max(0, Math.min(max, value)) : 0}
      className={cn('h-1.5 overflow-hidden rounded-full bg-line', className)}
    >
      <div className={cn('h-full rounded-full', barClassName || 'bg-brand')} style={{ width: `${pct}%` }} />
    </div>
  );
}
