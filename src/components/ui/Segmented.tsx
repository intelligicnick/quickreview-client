import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type SegmentedOption<T extends string> = { id: T; label: string; badge?: ReactNode; disabled?: boolean };

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  variant = 'track',
  className,
  'aria-label': ariaLabel,
}: {
  value: T;
  onChange: (id: T) => void;
  options: SegmentedOption<T>[];
  /** `chips` suits filters; the default track suits ranges and views. */
  variant?: 'track' | 'chips';
  className?: string;
  'aria-label'?: string;
}) {
  const chips = variant === 'chips';
  return (
    <div
      className={cn(
        'inline-flex min-w-0 max-w-full overflow-x-auto [scrollbar-width:none]',
        chips ? 'gap-2 md:flex-wrap md:overflow-visible' : 'gap-0.5 rounded-lg bg-line p-[3px]',
        className,
      )}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const pressed = opt.id === value;
        const off = Boolean(opt.disabled);
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={pressed}
            disabled={off}
            aria-disabled={off || undefined}
            onClick={() => !off && onChange(opt.id)}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 px-3 whitespace-nowrap transition-colors',
              off ? 'cursor-not-allowed opacity-45' : 'cursor-pointer',
              chips
                ? cn(
                    'rounded-lg border text-sm/[18px] font-medium max-md:focus-visible:-outline-offset-2 md:min-h-8 md:text-[13px]/[18px]',
                    pressed ? 'border-brand bg-blue-50 text-brand-dark' : 'border-[var(--color-control-border,#D0D5DD)] bg-white text-body hover:bg-paper',
                  )
                : cn(
                    'grow rounded-md text-[13px]/[18px] font-semibold focus-visible:-outline-offset-2 md:min-h-[30px]',
                    pressed ? 'bg-white text-ink ring-1 ring-(--color-control-border)' : 'text-body hover:text-ink',
                  ),
            )}
          >
            {opt.label}
            {opt.badge}
          </button>
        );
      })}
    </div>
  );
}
