import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { cn } from '../../lib/cn';

export function Field({
  label,
  hideLabel = false,
  prefix,
  className,
  inputClassName,
  error,
  id,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...inputProps
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> & {
  label: string;
  /** Keeps the label for screen readers, e.g. on a search field. */
  hideLabel?: boolean;
  prefix?: ReactNode;
  inputClassName?: string;
  error?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hasPrefix = Boolean(prefix);
  const textPrefix = typeof prefix === 'string';
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : 'text-[13px]/[18px] font-medium text-body'}>{label}</label>
      <div className="relative">
        {hasPrefix ? (
          <span
            id={`${inputId}-prefix`}
            aria-hidden={!textPrefix}
            className="pointer-events-none absolute top-1/2 left-3 flex -translate-y-1/2 text-base text-muted md:text-sm [&>svg]:size-4"
          >
            {prefix}
          </span>
        ) : null}
        <input
          id={inputId}
          aria-invalid={error ? true : invalid}
          aria-describedby={cn(describedBy, textPrefix && `${inputId}-prefix`, error && `${inputId}-error`) || undefined}
          className={cn(
            'min-h-12 w-full rounded-lg border border-[var(--color-control-border,#D0D5DD)] bg-white pr-3 text-base text-ink placeholder:text-muted md:min-h-10 md:text-sm',
            'disabled:cursor-not-allowed disabled:bg-paper disabled:text-muted aria-invalid:border-[var(--color-error,#DC2626)]',
            textPrefix ? 'pl-[50px] md:pl-[46px]' : hasPrefix ? 'pl-[38px]' : 'pl-3',
            inputClassName,
          )}
          {...inputProps}
        />
      </div>
      {error && (
        <p id={`${inputId}-error`} role="alert" className="flex items-start gap-1.5 text-xs/[17px] text-red-700">
          <CircleAlert size={14} aria-hidden className="mt-px shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
