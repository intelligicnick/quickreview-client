import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { cn } from '../../lib/cn';

type Variant = 'primary' | 'secondary' | 'dark' | 'ghost' | 'danger' | 'link';
type Size = 'sm' | 'md';

const VARIANT: Record<Variant, string> = {
  primary: 'border-transparent bg-brand text-white enabled:hover:bg-brand-dark enabled:active:bg-brand-dark',
  secondary: 'border-[var(--color-control-border,#D0D5DD)] bg-white text-body enabled:hover:bg-paper enabled:active:bg-line',
  dark: 'border-transparent bg-ink text-white enabled:hover:bg-ink/90',
  ghost: 'border-transparent bg-transparent text-body enabled:hover:bg-line/60 enabled:active:bg-line',
  danger: 'border-red-700/40 bg-white text-red-700 enabled:hover:bg-red-50 enabled:active:bg-red-50',
  link: 'border-transparent bg-transparent text-brand enabled:hover:text-brand-dark enabled:hover:underline',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean; children: ReactNode }) {
  const link = variant === 'link';
  return (
    <button
      type="button"
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(
        'inline-flex max-w-full cursor-pointer items-center justify-center gap-2 rounded-lg border py-1.5 text-[15px]/5 font-semibold transition-colors md:min-h-9 md:text-sm',
        '[&>svg]:size-[18px] [&>svg]:shrink-0 md:[&>svg]:size-4',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:text-muted',
        // The important flag outranks the shell's unlayered 44px mobile minimum.
        size === 'md' && !link ? 'max-md:min-h-12!' : 'min-h-11',
        link ? 'px-1' : cn('disabled:border-line disabled:bg-paper', size === 'sm' ? 'px-3' : 'px-4 md:px-3.5'),
        VARIANT[variant],
        className,
      )}
      {...props}
    >
      {loading && <LoaderCircle aria-hidden className="motion-safe:animate-spin" />}
      {children}
    </button>
  );
}
