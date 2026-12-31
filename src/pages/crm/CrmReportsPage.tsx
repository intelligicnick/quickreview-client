import { useState } from 'react';
import { CalendarCheck, CircleCheck, IndianRupee, UserPlus } from 'lucide-react';
import { CrmMoreSubpage } from '../../components/crm/CrmSubpage';
import { FilterBar } from '../../components/crm/CrmUi';
import { StatTile } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { formatInr, pendingAmount, startOfDay } from '../../lib/crm/format';

type Range = 'today' | 'week' | 'month' | 'all';
const RANGES: { id: Range; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Last 7 days' },
  { id: 'month', label: 'Past month' },
  { id: 'all', label: 'All time' },
];

function since(range: Range): Date {
  const d = startOfDay(new Date());
  if (range === 'week') d.setDate(d.getDate() - 7);
  if (range === 'month') d.setMonth(d.getMonth() - 1);
  return range === 'all' ? new Date(0) : d;
}

export function CrmReportsPage() {
  const { state } = useCrm();
  const [range, setRange] = useState<Range>('month');
  const from = since(range);
  const inRange = (iso: string) => new Date(iso) >= from;
  return (
    <CrmMoreSubpage title="Reports">
      <FilterBar label="Report range" value={range} onChange={setRange} options={RANGES} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatTile tone="green" icon={<CircleCheck />} label="Revenue" value={formatInr(state.payments.filter((p) => inRange(p.paidAt)).reduce((s, p) => s + p.amount, 0))} />
        <StatTile tone="blue" icon={<UserPlus />} label="New customers" value={state.customers.filter((c) => inRange(c.createdAt)).length} />
        <StatTile tone="amber" icon={<IndianRupee />} label="Pending payments" value={formatInr(state.sales.reduce((s, sale) => s + pendingAmount(sale), 0))} />
        <StatTile tone="purple" icon={<CalendarCheck />} label="Follow-ups done" value={state.followUps.filter((f) => f.completedAt && inRange(f.completedAt)).length} />
      </div>
    </CrmMoreSubpage>
  );
}
