import { cn } from '../../lib/cn';

type Props = {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name. */
  label: string;
  /** Visible text beside the switch. */
  text?: string;
  disabled?: boolean;
};

/** Compact switch for rows and settings where the shared Switch's inline label does not fit. */
export function ToggleSwitch({ checked, onChange, label, text, disabled }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-lg text-sm whitespace-nowrap text-body disabled:cursor-not-allowed disabled:opacity-60 md:min-h-6 md:min-w-0"
    >
      <span aria-hidden className={cn('h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors', checked ? 'bg-brand' : 'bg-(--color-toggle-off)')}>
        <span className={cn('block size-4 rounded-full bg-white motion-safe:transition-transform', checked && 'translate-x-4')} />
      </span>
      {text && <span aria-hidden>{text}</span>}
    </button>
  );
}
