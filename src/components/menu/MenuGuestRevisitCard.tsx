import { ChevronRight, Gift } from 'lucide-react';
import { cn } from '../../lib/cn';
import { rewardLabel } from '../../lib/revisit-merchant';
import type { RevisitCheckInResult } from '../../lib/revisit-check-in';

type Props = {
  data?: RevisitCheckInResult | null;
  onOpen: () => void;
  compact?: boolean;
};

export function MenuGuestRevisitCard({ data, onOpen, compact }: Props) {
  const ready = data?.entitledRewards?.find((r) => r.rewardCode);
  const next = data?.progress.nextReward;
  const total = data?.totalVisits ?? 0;
  const remaining = next ? next.threshold - total : data?.progress.remaining ?? 0;

  const title = data && total > 0
    ? (remaining > 0 ? `${total} visit${total === 1 ? '' : 's'}, ${remaining} more for ${rewardLabel(next!)}` : `${total} visit${total === 1 ? '' : 's'}`)
    : 'Get rewards on every visit';
  const subtitle = ready
    ? `${rewardLabel(ready)} is ready to use`
    : data && total > 0 && ready === undefined && (data.entitledRewards?.length ?? 0) > 0
      ? 'You have rewards to use'
      : `Count your visit with your mobile number`;

  return (
    <button type="button" onClick={onOpen}
      className={cn('flex w-full cursor-pointer items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/80 px-3 py-3 text-left hover:bg-blue-50',
        compact ? 'text-xs' : 'text-sm')}>
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg bg-white text-brand">
        <Gift size={compact ? 18 : 20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink [overflow-wrap:anywhere]">{title}</span>
        <span className={cn('block text-body', ready && 'font-medium text-green-700')}>{subtitle}</span>
      </span>
      <ChevronRight size={compact ? 16 : 18} className="shrink-0 text-muted" aria-hidden />
    </button>
  );
}