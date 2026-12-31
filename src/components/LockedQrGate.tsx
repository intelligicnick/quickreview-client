import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/cn';
import { Button } from './ui/Button';

type LockedQrGateProps = {
  /** Masked link shown under the message. Never copied or encoded. */
  linkPreview?: string;
  /** When set, overrides the default unlock copy. */
  reason?: 'expired' | 'inactive';
  unlockLabel?: string;
  /** When set, the button runs this instead of linking to Subscription. */
  onUnlockClick?: () => void;
  unlockTo?: string;
  className?: string;
  /** Borderless fill with a quieter button, for use inside a card. */
  embedded?: boolean;
};

export function LockedQrGate({
  linkPreview,
  reason,
  unlockLabel,
  onUnlockClick,
  unlockTo = '/app/subscription',
  className = '',
  embedded = false,
}: LockedQrGateProps) {
  const expired = reason === 'expired';
  // A custom handler's label describes that action, so it stays on the button.
  const message = onUnlockClick
    ? null
    : unlockLabel ??
      (expired ? 'Your plan has expired. Renew it to unlock your QR code and link.' : 'Select a plan to unlock your QR code and link.');
  const action = expired ? 'Renew plan' : 'View plans';

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-center',
        embedded ? 'rounded-lg bg-paper px-4 py-4 md:py-6' : 'rounded-xl border border-line bg-white px-4 py-6 md:py-10',
        className,
      )}
    >
      <span aria-hidden className={cn('flex size-11 shrink-0 items-center justify-center rounded-lg text-body', embedded ? 'bg-white max-md:hidden' : 'bg-paper')}>
        <Lock size={20} />
      </span>
      <div className="flex max-w-xs flex-col gap-1">
        <p className={cn('text-[15px]/[22px] font-semibold text-ink', embedded && 'max-md:sr-only')}>{expired ? 'Plan expired' : 'QR code locked'}</p>
        {message ? <p className="text-[13px]/[19px] text-body">{message}</p> : null}
        {linkPreview ? <p className="text-xs text-body [overflow-wrap:anywhere]">{linkPreview}</p> : null}
      </div>
      {onUnlockClick ? (
        <Button variant={embedded ? 'secondary' : 'primary'} onClick={onUnlockClick}>{unlockLabel ?? action}</Button>
      ) : (
        <Link to={unlockTo} className={embedded ? 'ui-btn' : 'ui-btn ui-btn-primary'}>{action}</Link>
      )}
    </div>
  );
}
