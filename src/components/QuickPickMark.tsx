import { cn } from '../lib/cn';

/** QuickPick wordmark: Q mark + “uick” + gradient “Pick” (matches QuickReview logo style). */
export function QuickPickMark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center tracking-tight', className)} role="img" aria-label="QuickPick">
      <img src="/logo-q.png" alt="" aria-hidden className="-ml-px h-[1.22em] w-auto shrink-0" />
      <span className="text-ink">uick</span>
      <span className="bg-[linear-gradient(135deg,var(--color-brand)_0%,#38bdf8_100%)] bg-clip-text text-transparent">
        Pick
      </span>
    </span>
  );
}