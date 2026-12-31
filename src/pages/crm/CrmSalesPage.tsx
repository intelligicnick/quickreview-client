import { Plus, ShoppingCart } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useCrmActions } from '../../components/crm/CrmActions';
import { CrmMoreSubpage } from '../../components/crm/CrmSubpage';
import { captionClass, ContactIcons, CrmTable, CustomerCell, FilterBar, usePaged } from '../../components/crm/CrmUi';
import { Button, EmptyState, IconButton, StatusPill, useIsMobile } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { formatInr, formatRelativeDay, paymentStatus, pendingAmount } from '../../lib/crm/format';
import { DEAL_STAGE_LABELS, DEAL_STAGES, salesLabel } from '../../lib/crm/terminology';
import type { DealStage, Sale } from '../../lib/crm/types';
import { joinParts } from '../../lib/crm/view';
import { paymentReminderMessage } from '../../lib/crm/whatsapp';

function PaymentPill({ sale }: { sale: Sale }) {
  if (sale.amount <= 0 && sale.received <= 0) return <StatusPill variant="neutral" label="No amount" />;
  const status = paymentStatus(sale);
  if (status === 'paid') return <StatusPill variant="active" label="Paid" dot={false} />;
  return <StatusPill variant="pending" label={status === 'partial' ? 'Part paid' : 'Unpaid'} />;
}

export function CrmSalesPage() {
  const { state, customerById, setDealStage } = useCrm();
  const { openSale, openPayment } = useCrmActions();
  const mobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const pendingOnly = params.get('filter') === 'pending';
  const all = state.sales.filter((s) => customerById(s.customerId));
  const owing = all.filter((s) => pendingAmount(s) > 0);
  const sales = pendingOnly ? owing : all;
  const { visible, more } = usePaged(sales);
  const title = salesLabel(state.profile?.businessType);

  const parts = (sale: Sale) => {
    const customer = customerById(sale.customerId)!;
    const due = pendingAmount(sale);
    const fu = state.followUps.find((f) => f.customerId === sale.customerId && !f.completedAt);
    return {
      customer, due,
      detail: joinParts([sale.title, fu && `Follow-up ${formatRelativeDay(fu.dueAt)}`]),
      stage: (
        <select aria-label={`Stage for ${customer.name}, ${sale.title}`} className="field w-auto! min-w-36" value={sale.stage}
          onChange={(e) => setDealStage(sale.id, e.target.value as DealStage)}>
          {DEAL_STAGES.map((s) => <option key={s} value={s}>{DEAL_STAGE_LABELS[s]}</option>)}
        </select>
      ),
      actions: <>
        {due > 0 && <Button variant="secondary" className="whitespace-nowrap" onClick={() => openPayment(undefined, sale.id)}>Record payment</Button>}
        <ContactIcons customer={customer} bordered={!mobile} message={due > 0 ? paymentReminderMessage(customer.name, due) : undefined} />
      </>,
    };
  };

  return (
    <CrmMoreSubpage title={title} description="Move deals forward and collect what’s due."
      mobileActions={<IconButton variant="ghost" aria-label="Add sale" onClick={() => openSale()}><Plus aria-hidden /></IconButton>}>
      <CrmTable label={title}
        toolbar={<FilterBar label="Payment filter" value={pendingOnly ? 'pending' : 'all'}
          onChange={(id) => setParams(id === 'pending' ? { filter: 'pending' } : {}, { replace: true })}
          options={[{ id: 'all', label: `All ${all.length}` }, { id: 'pending', label: `Money due ${owing.length}` }]} />}
        empty={sales.length ? undefined : (
          <EmptyState icon={<ShoppingCart />} title={pendingOnly ? 'Nothing due' : 'No sales yet'}
            description={pendingOnly ? 'Every sale is fully paid.' : 'Sales you add will be listed here.'}
            action={!pendingOnly && <Button variant="secondary" onClick={() => openSale()}>Add sale</Button>} />
        )}
        columns={[{ label: 'Customer', width: '28%' }, { label: 'Stage' }, { label: 'Amount', right: true }, { label: 'Due', right: true },
          { label: 'Payment' }, { label: 'Actions', right: true }]}
        rows={visible.map((sale) => {
          const p = parts(sale);
          return (
            <tr key={sale.id}>
              <td><CustomerCell customer={p.customer} detail={p.detail} size="sm" /></td>
              <td>{p.stage}</td>
              <td className="text-right">{formatInr(sale.amount)}</td>
              <td className="text-right"><strong>{p.due > 0 ? formatInr(p.due) : '—'}</strong></td>
              <td><PaymentPill sale={sale} /></td>
              <td><div className="flex items-center justify-end gap-1.5">{p.actions}</div></td>
            </tr>
          );
        })}
        mobileRows={visible.map((sale) => {
          const p = parts(sale);
          return (
            <li key={sale.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <CustomerCell customer={p.customer} detail={p.detail} className="flex-1" />
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-semibold tabular-nums">{formatInr(sale.amount)}</span>
                  <PaymentPill sale={sale} />
                </div>
              </div>
              {p.due > 0 && <p className={captionClass}>{formatInr(p.due)} still due</p>}
              {p.stage}
              <div className="flex items-center justify-end gap-2 [&>button]:flex-1">{p.actions}</div>
            </li>
          );
        })}
      />
      {more}
    </CrmMoreSubpage>
  );
}
