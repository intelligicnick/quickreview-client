import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function IconButton({
  className,
  variant = 'secondary',
  children,
  'aria-label': ariaLabel,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; 'aria-label': string; variant?: 'secondary' | 'ghost' }) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={ariaLabel}
      className={cn(
        'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-50 md:size-9',
        '[&>svg]:size-5 md:[&>svg]:size-4',
        variant === 'ghost'
          ? 'border-transparent bg-transparent text-body enabled:hover:bg-line/60 enabled:hover:text-ink'
          : 'border-[var(--color-control-border,#D0D5DD)] bg-white text-body enabled:hover:bg-paper',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
