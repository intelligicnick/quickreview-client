import type { ReactNode } from 'react';
import { CircleX, RefreshCw } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './Button';

const frame = 'flex flex-col items-center justify-center gap-2 px-4 py-8 text-center';
const iconTile = 'flex size-11 shrink-0 items-center justify-center rounded-lg [&>svg]:size-[22px]';
const heading = 'text-base/[23px] font-semibold text-ink';
const body = 'max-w-sm text-[15px]/[22px] text-muted md:text-sm';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className={cn(frame, 'rounded-xl border border-line bg-white')}>
      <div aria-hidden className={cn(iconTile, 'bg-blue-50 text-brand-dark')}>{icon}</div>
      <p className={heading}>{title}</p>
      <p className={body}>{description}</p>
      {action ? <div className="mt-1.5 max-w-full">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'This didn’t load',
  description = 'Check your connection and try again.',
  onRetry,
}: {
  title?: string;
  description?: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div className={frame}>
      <div aria-hidden className={cn(iconTile, 'bg-red-50 text-red-700')}><CircleX /></div>
      <div role="alert" className="flex flex-col items-center gap-2">
        <p className={heading}>{title}</p>
        {description ? <p className={body}>{description}</p> : null}
      </div>
      {onRetry && (
        <Button variant="secondary" className="mt-1.5" onClick={onRetry}>
          <RefreshCw aria-hidden />
          Try again
        </Button>
      )}
    </div>
  );
}

const skeletonWidths = ['w-[90%]', 'w-[72%]', 'w-[82%]', 'w-[64%]'];

export function LoadingState({ label = 'Loading', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" className="flex flex-col gap-3.5 p-4 md:p-5">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 motion-safe:animate-pulse" aria-hidden>
          <span className="size-9 shrink-0 rounded-full bg-line" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-3 w-2/5 rounded bg-line" />
            <div className={cn('h-3 rounded bg-line', skeletonWidths[i % skeletonWidths.length])} />
          </div>
        </div>
      ))}
    </div>
  );
}
