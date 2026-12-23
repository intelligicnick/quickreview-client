import { useMemo, useState } from 'react';
import { StatPill } from '../../components/crm/StatPill';
import { CrmSubpage } from '../../components/crm/CrmSubpage';
import { Segmented } from '../../components/ui/Segmented';
import { formatInr, pendingAmount, startOfDay } from '../../lib/crm/format';
import { crmPath } from '../../lib/crm/paths';
import { useCrm } from '../../lib/crm/context';

type Range = 'today' | 'week' | 'month' | 'all';

const RANGE_OPTIONS: { id: Range; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'all', label: 'All time' },
];

export function CrmReportsPage() {
  const { state } = useCrm();
  const [range, setRange] = useState<Range>('month');

  const since = useMemo(() => {
    const d = startOfDay(new Date());
    if (range === 'today') return d;
    if (range === 'week') {
      d.setDate(d.getDate() - 7);
      return d;
    }
    if (range === 'month') {
      d.setMonth(d.getMonth() - 1);
      return d;
    }
    return new Date(0);
  }, [range]);

  const inRange = (iso: string) => new Date(iso) >= since;

  const revenue = state.payments.filter((p) => inRange(p.paidAt)).reduce((s, p) => s + p.amount, 0);
  const newCustomers = state.customers.filter((c) => inRange(c.createdAt)).length;
  const pending = state.sales.reduce((s, sale) => s + pendingAmount(sale), 0);
  const followUpsDone = state.followUps.filter((f) => f.completedAt && inRange(f.completedAt)).length;

  return (
    <CrmSubpage backTo={crmPath('more')} backLabel="More" title="Reports">
      <Segmented
        className="flex w-full"
        aria-label="Report range"
        value={range}
        onChange={setRange}
        options={RANGE_OPTIONS}
      />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatPill compact label="Revenue" value={formatInr(revenue)} />
        <StatPill compact label="New customers" value={newCustomers} />
        <StatPill compact label="Pending payments" value={formatInr(pending)} />
        <StatPill compact label="Follow-ups done" value={followUpsDone} />
      </div>
    </CrmSubpage>
  );
}