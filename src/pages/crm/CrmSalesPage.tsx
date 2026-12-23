import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ContactActions } from '../../components/crm/ContactActions';
import { CrmSubpage, crmSecondaryLinkClass } from '../../components/crm/CrmSubpage';
import { Button } from '../../components/ui/Button';
import { formatInr, formatRelativeDay, pendingAmount, paymentStatus } from '../../lib/crm/format';
import { crmPath } from '../../lib/crm/paths';
import { paymentReminderMessage } from '../../lib/crm/whatsapp';
import { useCrm } from '../../lib/crm/context';
import { DEAL_STAGE_LABELS, salesLabel } from '../../lib/crm/terminology';

const STAGES = ['new', 'interested', 'quotation', 'negotiation', 'won', 'lost'] as const;

export function CrmSalesPage() {
  const navigate = useNavigate();
  const { state, customerById, setDealStage, logCall } = useCrm();
  const [params] = useSearchParams();
  const pendingOnly = params.get('filter') === 'pending';

  const sales = state.sales.filter((s) => !pendingOnly || pendingAmount(s) > 0);

  return (
    <CrmSubpage
      title={salesLabel(state.profile?.businessType)}
      description="Move deals forward with one tap."
      actions={
        <Button type="button" className="w-full sm:w-auto" onClick={() => navigate(crmPath('sales/new'))}>
          New sale
        </Button>
      }
    >
      <ul className="grid gap-2 lg:grid-cols-2">
        {sales.map((sale) => {
          const customer = customerById(sale.customerId);
          if (!customer) return null;
          const pending = pendingAmount(sale);
          const fu = state.followUps.find((f) => f.customerId === sale.customerId && !f.completedAt);
          return (
            <li key={sale.id} className="rounded-xl border border-line bg-white p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{customer.name}</p>
                  <p className="truncate text-[11px] text-muted">{sale.title}</p>
                  <p className="mt-0.5 font-display text-base font-bold tabular-nums">{formatInr(sale.amount)}</p>
                </div>
                <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand-dark">
                  {DEAL_STAGE_LABELS[sale.stage]}
                </span>
              </div>
              <p className="mt-1 text-[10px] text-muted">
                {paymentStatus(sale)}
                {pending > 0 ? ` · ${formatInr(pending)} pending` : ''}
                {fu ? ` · FU ${formatRelativeDay(fu.dueAt)}` : ''}
              </p>
              <select
                className="field mt-2 !min-h-10 py-2 text-sm"
                value={sale.stage}
                onChange={(e) => setDealStage(sale.id, e.target.value as typeof sale.stage)}
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {DEAL_STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
              <div className="mt-3">
                <ContactActions
                  mobile={customer.mobile}
                  whatsAppMessage={pending > 0 ? paymentReminderMessage(customer.name, pending) : undefined}
                  onCall={() => logCall(customer.id)}
                  compact
                />
              </div>
              {pending > 0 ? (
                <Link to={crmPath(`payments/new?sale=${sale.id}`)} className={`${crmSecondaryLinkClass} mt-2`}>
                  Record payment
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
    </CrmSubpage>
  );
}