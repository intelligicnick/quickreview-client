import { Link } from 'react-router-dom';
import { Gift, Sparkles } from 'lucide-react';
import { RevisitVisitStampGrid } from '../revisit/RevisitVisitStampGrid';
import type { RevisitCheckInResult } from '../../lib/revisit-check-in';

type Props = {
  revisitPath: string;
  data: RevisitCheckInResult;
};

export function MenuGuestRevisitCard({ revisitPath, data }: Props) {
  const { progress, totalVisits } = data;
  const pct =
    progress.nextReward && progress.progressTarget
      ? Math.min(100, Math.round((progress.progressCurrent / progress.progressTarget) * 100))
      : 100;

  return (
    <section className="rounded-2xl border border-brand/20 bg-gradient-to-br from-brand/5 to-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Your visits</p>
          <p className="mt-1 text-lg font-black tabular-nums text-brand">
            {totalVisits} {totalVisits === 1 ? 'visit' : 'visits'}
          </p>
        </div>
        <Link
          to={revisitPath}
          className="shrink-0 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand/40"
        >
          Rewards
        </Link>
      </div>

      <div className="mt-3">
        <RevisitVisitStampGrid totalVisits={totalVisits} size="sm" />
      </div>

      {progress.hasRewards && progress.nextReward ? (
        <div className="mt-4 rounded-xl bg-white/80 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <Sparkles className="h-3.5 w-3.5 text-brand" aria-hidden />
            Next: {progress.nextReward.name}
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {progress.progressCurrent} / {progress.progressTarget} visits
            {progress.remaining > 0 ? ` · ${progress.remaining} more to unlock` : ''}
          </p>
        </div>
      ) : null}

      {(data.entitledRewards?.length ?? 0) > 0 ? (
        <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-ink">
          <Gift className="h-3.5 w-3.5 text-brand" aria-hidden />
          {data.entitledRewards!.length} active offer{data.entitledRewards!.length === 1 ? '' : 's'} — open Rewards
        </div>
      ) : null}
    </section>
  );
}