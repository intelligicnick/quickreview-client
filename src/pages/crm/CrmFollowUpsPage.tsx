import { useEffect, useState } from 'react';
import { CalendarClock, Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useCrmActions } from '../../components/crm/CrmActions';
import { CrmTabPage } from '../../components/crm/CrmSubpage';
import { cardClass, FilterBar, stackClass, usePaged } from '../../components/crm/CrmUi';
import { FollowUpHeading, FollowUpItem } from '../../components/crm/FollowUpItem';
import { Button, EmptyState, IconButton, useIsMobile } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { startOfDay } from '../../lib/crm/format';
import type { FollowUp } from '../../lib/crm/types';
import { followUpBucket, type FollowUpBucket } from '../../lib/crm/view';

const BUCKETS: { id: FollowUpBucket; label: string; empty: string }[] = [
  { id: 'overdue', label: 'Overdue', empty: 'Nothing overdue' },
  { id: 'today', label: 'Today', empty: 'Nothing due today' },
  { id: 'upcoming', label: 'Upcoming', empty: 'No upcoming follow-ups' },
  { id: 'done', label: 'Done', empty: 'No completed follow-ups' },
];

export function CrmFollowUpsPage() {
  const { state, customerById, completeFollowUp } = useCrm();
  const { openFollowUp } = useCrmActions();
  const mobile = useIsMobile();
  const [params] = useSearchParams();
  const completeId = params.get('complete');
  useEffect(() => { if (completeId) completeFollowUp(completeId); }, [completeId, completeFollowUp]);

  const all = state.followUps.filter((f) => customerById(f.customerId));
  const inBucket = (id: FollowUpBucket) => all.filter((f) => followUpBucket(f) === id);
  const [bucket, setBucket] = useState<FollowUpBucket>(() => BUCKETS.slice(0, 3).find((b) => inBucket(b.id).length)?.id ?? 'today');
  const when = (f: FollowUp) => f.completedAt ?? f.dueAt;
  const list = inBucket(bucket).sort((a, b) => (bucket === 'done' ? when(b).localeCompare(when(a)) : a.dueAt.localeCompare(b.dueAt)));
  const { visible, more } = usePaged(list, 30);

  const groups = new Map<number, FollowUp[]>();
  for (const f of visible) {
    const day = startOfDay(new Date(when(f))).getTime();
    groups.set(day, [...(groups.get(day) ?? []), f]);
  }
  const canAdd = state.customers.length > 0;

  return (
    <CrmTabPage title="Follow-ups" mobileActions={canAdd && <IconButton variant="ghost" aria-label="Add follow-up" onClick={() => openFollowUp()}><Plus aria-hidden /></IconButton>}>
      <div className="flex flex-wrap items-center justify-between gap-3 max-md:flex-col max-md:flex-nowrap max-md:items-stretch">
        <FilterBar label="Follow-up status" value={bucket} onChange={setBucket}
          options={BUCKETS.map((b) => ({ id: b.id, label: `${b.label} ${inBucket(b.id).length}` }))} />
        {!mobile && canAdd && list.length > 0 && <Button variant="secondary" onClick={() => openFollowUp()}><Plus aria-hidden />Add follow-up</Button>}
      </div>
      {list.length === 0 ? (
        <EmptyState icon={<CalendarClock />} title={BUCKETS.find((b) => b.id === bucket)!.empty}
          description={bucket === 'done' ? 'Follow-ups you mark as done show here.' : 'Add a follow-up to remember when to get in touch with a customer.'}
          action={canAdd && bucket !== 'done' && <Button variant="secondary" onClick={() => openFollowUp()}>Add follow-up</Button>} />
      ) : (
        <div className={mobile ? stackClass : cardClass}>
          {[...groups].map(([day, items]) => (
            <section key={day} className={mobile ? 'flex flex-col gap-3' : 'not-first:border-t not-first:border-line'}>
              <FollowUpHeading iso={when(items[0])} />
              <ul className={mobile ? 'flex flex-col gap-3' : undefined}>
                {items.map((f) => <FollowUpItem key={f.id} followUp={f} customer={customerById(f.customerId)!} primary={f.id === visible[0].id} />)}
              </ul>
            </section>
          ))}
        </div>
      )}
      {more}
    </CrmTabPage>
  );
}
