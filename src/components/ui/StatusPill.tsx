import { cn } from '../../lib/cn';

export type StatusPillVariant = 'live' | 'active' | 'expired' | 'pending' | 'offer' | 'connected' | 'neutral';

const STYLES: Record<StatusPillVariant, { wrap: string; dot?: boolean; label: string }> = {
  live: { wrap: 'bg-green-50 text-green-700', dot: true, label: 'Live' },
  active: { wrap: 'bg-green-50 text-green-700', dot: true, label: 'Active' },
  connected: { wrap: 'bg-green-50 text-green-700', dot: true, label: 'Connected' },
  expired: { wrap: 'bg-red-50 text-red-700', label: 'Expired' },
  pending: { wrap: 'bg-amber-50 text-amber-800', label: 'Pending' },
  offer: { wrap: 'bg-blue-50 text-brand-dark', label: 'Offer' },
  neutral: { wrap: 'bg-paper text-body', label: 'Inactive' },
};

export function StatusPill({
  variant,
  label,
  dot,
  className,
}: {
  variant: StatusPillVariant;
  label?: string;
  dot?: boolean;
  className?: string;
}) {
  const style = STYLES[variant];
  return (
    <span
      className={cn(
        'inline-flex min-h-[22px] max-w-full items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold md:whitespace-nowrap',
        style.wrap,
        className,
      )}
    >
      {(dot ?? style.dot) && <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden />}
      {label ?? style.label}
    </span>
  );
}
