import { cn } from '../../lib/cn';

export function Switch({
  checked,
  onChange,
  label,
  id,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  id: string;
  disabled?: boolean;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2.5 rounded-lg text-left text-[15px]/[22px] text-ink disabled:cursor-not-allowed disabled:opacity-50 md:min-h-6 md:text-sm"
    >
      <span
        aria-hidden
        className={cn(
          'h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors',
          checked ? 'bg-brand' : 'bg-[var(--color-toggle-off,#98A2B3)]',
        )}
      >
        <span className={cn('block size-4 rounded-full bg-white motion-safe:transition-transform', checked && 'translate-x-4')} />
      </span>
      <span id={`${id}-label`}>{label}</span>
    </button>
  );
}
