import { Link } from 'react-router-dom';
import { ChevronRight, Gift } from 'lucide-react';
import { RevisitVisitStampGrid } from '../revisit/RevisitVisitStampGrid';
import { ProgressBar } from '../ui/ProgressBar';
import type { RevisitCheckInResult } from '../../lib/revisit-check-in';

export function MenuGuestRevisitCard({ revisitPath, data }: { revisitPath: string; data: RevisitCheckInResult }) {
  const { progress, totalVisits } = data;
  const offers = data.entitledRewards?.length ?? 0;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px]/[18px] font-medium text-muted">Your visits</p>
          <p className="text-lg/[26px] font-semibold text-ink tabular-nums">{totalVisits} {totalVisits === 1 ? 'visit' : 'visits'}</p>
        </div>
        <Link to={revisitPath} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-(--color-control-border) px-3 text-sm font-semibold text-body hover:bg-paper">
          Rewards<ChevronRight size={16} aria-hidden />
        </Link>
      </div>
      <RevisitVisitStampGrid totalVisits={totalVisits} size="sm" />
      {progress.hasRewards && progress.nextReward ? (
        <div className="flex flex-col gap-2 rounded-lg bg-paper p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Gift size={16} className="text-brand" aria-hidden />Next: {progress.nextReward.name}</p>
          <ProgressBar aria-label="Progress to next reward" value={progress.progressTarget ? progress.progressCurrent : 1} max={progress.progressTarget || 1} />
          <p className="text-xs/[17px] text-body">{progress.progressCurrent} / {progress.progressTarget} visits{progress.remaining > 0 ? ` · ${progress.remaining} more to unlock` : ''}</p>
        </div>
      ) : null}
      {offers > 0 ? (
        <p className="flex items-center gap-2 text-[13px]/[19px] font-semibold text-green-700">
          <Gift size={16} aria-hidden />{offers} active offer{offers === 1 ? '' : 's'}. Open Rewards to use {offers === 1 ? 'it' : 'them'}.
        </p>
      ) : null}
    </section>
  );
}
