import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatIndianPhone } from '../../lib/format-phone';
import { crmPath } from '../../lib/crm/paths';
import { DEAL_STAGE_LABELS } from '../../lib/crm/terminology';
import { formatRelativeDay } from '../../lib/crm/format';
import type { Customer, FollowUp } from '../../lib/crm/types';
import { ContactActions } from './ContactActions';
import { CrmAvatar } from './CrmAvatar';

type Props = {
  customer: Customer;
  nextFollowUp?: FollowUp | null;
  onCall?: () => void;
  compact?: boolean;
};

export function CustomerCard({ customer, nextFollowUp, onCall, compact = false }: Props) {
  if (compact) {
    return (
      <article className="rounded-xl border border-line bg-white p-2.5">
        <div className="flex items-center gap-2">
        <Link to={crmPath(`customers/${customer.id}`)} className="flex min-w-0 flex-1 items-center gap-2">
          <CrmAvatar name={customer.name} className="!h-8 !w-8 text-[11px]" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{customer.name}</p>
            <p className="truncate text-[11px] text-muted">
              {customer.company ? `${customer.company} · ` : ''}
              {formatIndianPhone(customer.mobile)}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        </Link>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="rounded-full bg-brand/10 px-2 py-0.5 font-semibold text-brand-dark">
            {DEAL_STAGE_LABELS[customer.status]}
          </span>
          {nextFollowUp && !nextFollowUp.completedAt ? (
            <span className="text-muted">FU {formatRelativeDay(nextFollowUp.dueAt)}</span>
          ) : null}
        </div>
        <ContactActions mobile={customer.mobile} name={customer.name} onCall={onCall} compact />
        </div>
      </article>
    );
  }

  return (
    <article className="rounded-2xl border border-line bg-white p-4 shadow-sm shadow-slate-200/30">
      <Link to={crmPath(`customers/${customer.id}`)} className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 gap-3">
          <CrmAvatar name={customer.name} />
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-ink">{customer.name}</h3>
            {customer.company ? <p className="truncate text-sm text-muted">{customer.company}</p> : null}
            <p className="mt-1 text-sm text-muted">{formatIndianPhone(customer.mobile)}</p>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-brand/10 px-2.5 py-1 font-medium text-brand-dark">
          {DEAL_STAGE_LABELS[customer.status]}
        </span>
        {nextFollowUp && !nextFollowUp.completedAt ? (
          <span className="text-muted">Follow-up {formatRelativeDay(nextFollowUp.dueAt)}</span>
        ) : null}
      </div>
      <div className="mt-3">
        <ContactActions mobile={customer.mobile} name={customer.name} onCall={onCall} compact />
      </div>
    </article>
  );
}