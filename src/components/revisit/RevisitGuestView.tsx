import type { FormEvent, ReactNode } from 'react';
import { ArrowLeft, Check, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { mediaSrc } from '../../lib/api';
import { cn } from '../../lib/cn';
import type { RevisitCheckInResult } from '../../lib/revisit-check-in';
import { rewardLabel, visitsLabel } from '../../lib/revisit-merchant';
import { Alert, Button, Field } from '../ui';
import { RevisitVisitStampGrid } from './RevisitVisitStampGrid';

export function RevisitGuestFrame({ businessName, back, compact, bannerImageUrl, children }: {
  businessName: string;
  back?: ReactNode;
  compact?: boolean;
  bannerImageUrl?: string | null;
  children: ReactNode;
}) {
  const Name = compact ? 'p' : 'h1';
  return (
    <div className="flex min-h-dvh flex-1 flex-col [overflow-wrap:anywhere]">
      <header className={cn('relative shrink-0 overflow-hidden text-white', compact ? 'px-3 pt-5 pb-[30px]' : 'px-4 pt-[max(12px,env(safe-area-inset-top))] pb-9')}>
        {bannerImageUrl && <>
          <img src={mediaSrc(bannerImageUrl)} alt="" className="absolute inset-0 size-full object-cover" />
          <div aria-hidden className="absolute inset-0 bg-ink/60" />
        </>}
        {!bannerImageUrl && <div aria-hidden className="absolute inset-0 bg-brand-dark" />}
        <div className="relative mx-auto max-w-md">
          {back && <div className="-mt-2 -ml-2.5">{back}</div>}
          <Name className={cn('font-bold lowercase', compact ? 'text-xl/[26px]' : 'text-[26px]/[34px]')}>{businessName}</Name>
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

function RewardVoucher({ value, code, compact }: { value: string; code?: string; compact?: boolean }) {
  return (
    <div className={cn('rounded-xl border border-dashed border-brand/40 bg-blue-50/70 px-4 py-4 text-center', compact && 'py-3')}>
      <p className="text-[13px]/[18px] font-medium text-muted">Your reward</p>
      <p className={cn('font-bold text-ink', compact ? 'text-2xl/8' : 'text-[32px]/10')}>{value}</p>
      {code && <p className={cn('mt-1 font-bold tracking-wide text-brand', compact ? 'text-xl/7' : 'text-2xl/8')}>{code}</p>}
      <p className="mt-2 text-[13px]/[19px] text-muted">Show this code to staff before you pay</p>
    </div>
  );
}

export function RevisitGuestForm({ businessName, nameRequired, mobile = '', name = '', onMobile, onName, onSubmit, submitting, error, compact }: {
  businessName: string;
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
      <Heading compact={compact} title="Count your visit" subtitle="Get rewards on your visits when you count them here." />
      <div>
        <Field
          label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20}
          prefix={typedCode ? undefined : '+91'} placeholder="10-digit number" inputClassName={tall}
          value={mobile} onChange={(e) => onMobile?.(e.target.value)}
        />
        <p className="mt-1.5 text-[13px]/[19px] text-muted">{businessName} uses it to count your visits</p>
      </div>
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
    'flex w-full items-center justify-center rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-dark',
    compact ? 'min-h-10 text-sm' : 'min-h-12 text-[15px]',
  );
  return to ? <Link to={to} className={cls}>See the menu</Link> : <span className={cls}>See the menu</span>;
}

export function RevisitGuestResult({ result, businessName, compact, action, children }: {
  result: RevisitCheckInResult;
  businessName?: string;
  compact?: boolean;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const { totalVisits, progress, unlockedReward, alreadyCheckedInToday } = result;
  const entitled = result.entitledRewards ?? [];
  const upcoming = result.upcomingRewards ?? [];
  const fresh = unlockedReward && {
    name: unlockedReward.name,
    ...entitled.find((r) => r.id === unlockedReward.customerRewardId),
    rewardCode: unlockedReward.rewardCode,
  };
  const activeReward = fresh ?? entitled.find((r) => r.rewardCode);
  const next = progress.nextReward;
  const masked = result.customer.mobileMasked?.replace(/\D/g, '').slice(-5) ?? '';
  const caption = compact ? 'text-[13px]/[19px]' : 'text-sm/5';

  if (alreadyCheckedInToday && totalVisits > 0 && !fresh) {
    const nextReward = upcoming[0];
    return (
      <>
        <Heading big compact={compact} title={visitsLabel(totalVisits)} subtitle={masked ? `Number ending ${masked}` : ''} />
        <RevisitVisitStampGrid totalVisits={totalVisits} target={next?.threshold ?? 5} max={5} size={compact ? 'sm' : 'md'} />
        {activeReward && <RewardVoucher value={rewardLabel(activeReward)} code={activeReward.rewardCode} compact={compact} />}
        {result.nextVisitLabel && (
          <div className="flex gap-2 rounded-lg bg-blue-50 px-3 py-2.5 text-[13px]/[19px] text-brand-dark">
            <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
            <p>Today&apos;s visit is already counted. Your next one counts from {result.nextVisitLabel} tomorrow.</p>
          </div>
        )}
        {nextReward && (
          <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
            <div>
              <p className="font-bold text-ink">{rewardLabel(nextReward)}</p>
              <p className={cn('text-muted', caption)}>Next reward, after {nextReward.visitThreshold} visits</p>
            </div>
            <span className="shrink-0 rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-body">{nextReward.visitsRemaining} to go</span>
          </div>
        )}
        {action}
        {children}
      </>
    );
  }

  const firstVisit = totalVisits === 1 && fresh;
  const title = fresh
    ? (firstVisit ? 'First visit counted' : `Visit ${totalVisits} counted`)
    : visitsLabel(totalVisits);
  const subtitle = fresh
    ? (firstVisit ? `Welcome to ${businessName ?? result.businessName}.` : `Thanks for coming back.`)
    : (next ? `${progress.remaining} more for ${rewardLabel(next)}` : 'Thanks for visiting.');

  return (
    <>
      {fresh && (
        <span aria-hidden className={cn('grid place-items-center self-center rounded-lg bg-green-50 text-green-700', compact ? 'size-11' : 'size-12')}>
          <Check size={compact ? 22 : 24} />
        </span>
      )}
      <Heading big={Boolean(fresh)} compact={compact} title={title} subtitle={subtitle} />
      {fresh && <RewardVoucher value={rewardLabel(fresh)} code={fresh.rewardCode} compact={compact} />}
      {!fresh && activeReward && <RewardVoucher value={rewardLabel(activeReward)} code={activeReward.rewardCode} compact={compact} />}
      {fresh && next && totalVisits < (next.threshold ?? 0) && (
        <p className={cn('text-center font-semibold text-ink', caption)}>{progress.remaining} more visits for {rewardLabel(next)}</p>
      )}
      <RevisitVisitStampGrid totalVisits={totalVisits} target={next?.threshold ?? 5} max={5} size={compact ? 'sm' : 'md'} />
      {fresh && action}
      {!fresh && action}
      {children}
    </>
  );
}