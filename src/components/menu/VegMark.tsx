import { cn } from '../../lib/cn';

/** Veg = square + circle; non-veg = square + triangle (shape, not colour alone). */
export function VegMark({ isNonVeg, className }: { isNonVeg: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 12 12" role="img" aria-label={isNonVeg ? 'Non-veg' : 'Veg'}
      className={cn('mr-1.5 inline size-3 shrink-0 -translate-y-px', isNonVeg ? 'text-red-700' : 'text-green-700', className)}>
      <rect x="0.75" y="0.75" width="10.5" height="10.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {isNonVeg ? <path d="M6 3 9 8.5H3z" fill="currentColor" /> : <circle cx="6" cy="6" r="2.75" fill="currentColor" />}
    </svg>
  );
}