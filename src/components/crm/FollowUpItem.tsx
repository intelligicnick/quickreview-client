import { CalendarClock, Check } from 'lucide-react';
import { useCrm } from '../../lib/crm/context';
import { formatFollowUpGroupHeading, formatFollowUpTime } from '../../lib/crm/format';
import type { Customer, FollowUp } from '../../lib/crm/types';
import { Button, StatusPill, useIsMobile } from '../ui';
import { useCrmActions } from './CrmActions';
import { ContactLinks, CustomerCell } from './CrmUi';

export const followUpMessage = (f: FollowUp, c: Customer) => `Hi ${c.name}, ${f.reason}`;

export function FollowUpHeading({ iso, as: Tag = 'h2' }: { iso: string; as?: 'h2' | 'h3' | 'p' }) {
  return (
    <Tag className="text-[13px]/[19px] font-medium text-muted md:border-b md:border-line md:bg-(--color-table-header) md:px-5 md:py-2.5">
      {formatFollowUpGroupHeading(iso)}
    </Tag>
  );
}

export function FollowUpItem({ followUp: f, customer, primary = true }: { followUp: FollowUp; customer: Customer; primary?: boolean }) {
  const { completeFollowUp } = useCrm();
  const { openFollowUp, notify } = useCrmActions();
  const mobile = useIsMobile();
  const reason = f.reason || 'Follow-up';
  const actions = f.completedAt ? <StatusPill variant="active" label={`Done ${formatFollowUpTime(f.completedAt)}`} /> : (
    <>
      <ContactLinks customer={customer} message={followUpMessage(f, customer)} className="crm-tall" />
      <Button variant="secondary" onClick={() => openFollowUp(customer.id, { rescheduleId: f.id })}><CalendarClock aria-hidden />Move</Button>
      <Button variant={primary ? 'primary' : 'secondary'} onClick={() => {
        completeFollowUp(f.id);
        notify({ text: `Follow-up with ${customer.name} marked as done.` });
      }}><Check aria-hidden />Done</Button>
    </>
  );

  if (mobile) {
    return (
      <li className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4">
        <CustomerCell customer={customer} />
        <p>{reason}</p>
        {f.completedAt ? <div>{actions}</div> : <div className="grid grid-cols-2 gap-x-2 gap-y-3">{actions}</div>}
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3.5 not-last:border-b not-last:border-line">
      <CustomerCell customer={customer} detail={reason} className="flex-[1_1_260px]" />
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </li>
  );
}
