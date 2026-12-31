import type { FormEvent, ReactNode } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import type { RevisitCheckInResult } from '../../lib/revisit-check-in';
import { rewardLabel, visitsLabel } from '../../lib/revisit-merchant';
import { Alert, Button, Field, StatusPill } from '../ui';
import { RevisitVisitStampGrid } from './RevisitVisitStampGrid';

/** `compact` fits the view inside the desktop phone preview. */

export function RevisitGuestFrame({ businessName, back, compact, children }: {
  businessName: string;
  back?: ReactNode;
  compact?: boolean;
  children: ReactNode;
}) {
  const Name = compact ? 'p' : 'h1';
  return (
    <div className="flex flex-1 flex-col [overflow-wrap:anywhere]">
      <header className={cn('shrink-0 bg-brand-dark text-white', compact ? 'px-3 pt-5 pb-[30px]' : 'px-4 pt-[max(20px,env(safe-area-inset-top))] pb-9')}>
        <div className="mx-auto max-w-md">
          {back && <div className="-mt-2 -ml-2.5">{back}</div>}
          <Name className={cn('font-bold', compact ? 'text-xl/[26px]' : 'text-[26px]/[34px]')}>{businessName}</Name>
        </div>
      </header>
      <div className={cn('relative -mt-4 flex-1 rounded-t-[16px] bg-white py-5', compact ? 'px-3.5' : 'flex flex-col px-4 pb-[max(24px,env(safe-area-inset-bottom))]')}>
        <div className={cn('mx-auto flex w-full max-w-md flex-1 flex-col', compact ? 'gap-3.5 text-sm/5' : 'gap-5 text-[15px]/[22px]')}>{children}</div>
      </div>
    </div>
  );
}

export function RevisitBack({ to, onClick }: { to?: string | null; onClick?: () => void }) {
  const cls = 'grid size-11 cursor-pointer place-items-center rounded-full text-white hover:bg-white/15 focus-visible:outline-white!';
  return to
    ? <Link to={to} aria-label="Back to store" className={cls}><ArrowLeft size={20} aria-hidden /></Link>
    : <button type="button" aria-label="Back" onClick={onClick} className={cls}><ArrowLeft size={20} aria-hidden /></button>;
}

function Heading({ title, subtitle, compact, big }: { title: string; subtitle: string; compact?: boolean; big?: boolean }) {
  const H = compact ? 'p' : 'h2';
  return (
    <div className="text-center">
      <H className={cn('text-ink', big ? 'font-bold' : 'font-semibold', compact ? (big ? 'text-[22px]/[30px]' : 'text-lg/[26px]') : 'text-2xl/8')}>{title}</H>
      <p className={cn('text-muted', compact && 'text-[13px]/[19px]')}>{subtitle}</p>
    </div>
  );
}

export function RevisitGuestForm({ nameRequired, mobile = '', name = '', onMobile, onName, onSubmit, submitting, error, compact }: {
  nameRequired: boolean;
  mobile?: string;
  name?: string;
  onMobile?: (v: string) => void;
  onName?: (v: string) => void;
  onSubmit?: (e: FormEvent) => void;
  submitting?: boolean;
  error?: string | null;
  compact?: boolean;
}) {
  const tall = compact ? undefined : 'min-h-12! text-base!';
  const typedCode = /^(\+|91\d{10}$)/.test(mobile.trim());
  return (
    <form noValidate onSubmit={onSubmit ?? ((e) => e.preventDefault())} className={cn('flex flex-col', compact ? 'gap-3.5' : 'gap-5')}>
      <Heading compact={compact} title="Count your visit" subtitle="Enter your number to see your visits and rewards." />
      <Field
        label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20}
        prefix={typedCode ? undefined : '+91'} placeholder="10-digit number" inputClassName={tall}
        value={mobile} onChange={(e) => onMobile?.(e.target.value)}
      />
      <Field
        label={nameRequired ? 'Name' : 'Name (optional)'} autoComplete="name" required={nameRequired} maxLength={120}
        placeholder="Your name" inputClassName={tall}
        value={name} onChange={(e) => onName?.(e.target.value)}
      />
      {error && <Alert variant="error">{error}</Alert>}
      <Button type="submit" loading={submitting} className={cn('w-full', compact ? 'min-h-10!' : 'min-h-12! text-[15px]!')}>
        {submitting ? 'Counting…' : 'Count my visit'}
      </Button>
      <p className={cn('text-center text-muted', compact ? 'text-xs/[17px]' : 'text-[13px]/[19px]')}>No app or password needed</p>
    </form>
  );
}

export function RevisitMenuLink({ to, compact }: { to?: string; compact?: boolean }) {
  const cls = cn(
    'flex w-full items-center justify-center rounded-lg border border-(--color-control-border) bg-white px-4 font-semibold text-body hover:bg-paper',
    compact ? 'min-h-10 text-sm' : 'min-h-12 text-[15px]',
  );
  return to ? <Link to={to} className={cls}>See the menu</Link> : <span className={cls}>See the menu</span>;
}

export function RevisitGuestResult({ result, compact, action, children }: {
  result: RevisitCheckInResult; compact?: boolean; action?: ReactNode; children?: ReactNode;
}) {
  const { totalVisits, progress, unlockedReward, alreadyCheckedInToday } = result;
  const entitled = result.entitledRewards ?? [];
  const upcoming = result.upcomingRewards ?? [];
  const fresh = unlockedReward && {
    name: unlockedReward.name,
    ...entitled.find((r) => r.id === unlockedReward.customerRewardId),
    rewardCode: unlockedReward.rewardCode,
  };
  const others = entitled.filter((r) => r.id !== unlockedReward?.customerRewardId);
  const guest = result.customer.name?.trim();
  const thanks = `${totalVisits <= 1 ? 'Thanks for visiting' : 'Thanks for coming back'}${guest ? `, ${guest}` : ''}.`;
  const next = progress.nextReward;
  const caption = compact ? 'text-[13px]/[19px]' : 'text-sm/5';

  return (
    <>
      {fresh ? (
        <>
          <span aria-hidden className={cn('grid place-items-center self-center rounded-lg bg-green-50 text-green-700', compact ? 'size-11' : 'size-14')}>
            <Check size={compact ? 22 : 28} />
          </span>
          <Heading compact={compact} title={`Visit ${totalVisits} counted`} subtitle={thanks} />
          <div className="rounded-xl bg-amber-50 p-4 text-center text-xs/[17px] text-amber-800">
            <p className="font-medium">You’ve earned</p>
            <p className={cn('font-bold text-ink', compact ? 'text-[26px]/[34px]' : 'text-[32px]/10')}>{rewardLabel(fresh)}</p>
            {fresh.rewardValue && fresh.rewardValue !== fresh.name && <p className="text-sm/5 font-medium text-ink">{fresh.name}</p>}
            {fresh.description && <p className="text-[13px]/[19px] text-body">{fresh.description}</p>}
            {fresh.rewardCode && <p className="mt-2 text-sm/5 font-semibold tracking-wider text-ink">Code {fresh.rewardCode}</p>}
            <p className="mt-1">Show this screen when you pay</p>
          </div>
        </>
      ) : (
        <Heading
          big compact={compact} title={visitsLabel(totalVisits)}
          subtitle={next ? `${guest ? `${guest}, ` : ''}${progress.remaining} more for ${rewardLabel(next)}` : thanks}
        />
      )}
      {alreadyCheckedInToday && <Alert>You’ve already checked in. Your visit count stays the same.</Alert>}
      {fresh && action}
      {fresh && next && <p className={cn('-mb-1 text-center text-muted', caption)}>{progress.remaining} more for {rewardLabel(next)}</p>}
      <RevisitVisitStampGrid totalVisits={totalVisits} target={next?.threshold ?? totalVisits} max={5} size={compact ? 'sm' : 'md'} />

      {progress.hasRewards && (others.length > 0 || upcoming.length > 0) && (
        <ul aria-label="Rewards">
          {others.map((r) => (
            <RewardRow key={r.id} reward={r} caption={caption} meta={r.rewardCode ? `Code ${r.rewardCode}` : ''}>
              <StatusPill variant="active" dot={false} label="Earned" />
            </RewardRow>
          ))}
          {upcoming.map((r) => (
            <RewardRow key={r.id} reward={r} caption={caption} meta={visitsLabel(r.visitThreshold)}>
              <StatusPill variant="neutral" label={`${r.visitsRemaining} to go`} className="whitespace-nowrap" />
            </RewardRow>
          ))}
        </ul>
      )}
      {progress.hasRewards && !entitled.length && !upcoming.length && !fresh && (
        <p className={cn('text-center text-muted', caption)}>No rewards to redeem right now.</p>
      )}
      {others.some((r) => r.rewardCode) && <p className={cn('-mt-2 text-muted', caption)}>Show your reward code to staff to redeem it.</p>}
      {!fresh && action}
      {children}
    </>
  );
}

function RewardRow({ reward, meta, caption, children }: {
  reward: { name: string; rewardValue: string | null; description: string | null };
  meta: string;
  caption: string;
  children: ReactNode;
}) {
  const label = rewardLabel(reward);
  const line = [label !== reward.name ? reward.name : '', meta].filter(Boolean).join(', ');
  return (
    <li className="flex items-center gap-2.5 border-t border-line py-2.5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{label}</p>
        {line && <p className={cn('text-muted', caption)}>{line}</p>}
        {reward.description && <p className={cn('text-muted', caption)}>{reward.description}</p>}
      </div>
      {children}
    </li>
  );
}
