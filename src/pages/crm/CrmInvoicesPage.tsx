import { ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CrmTabPage } from '../../components/crm/CrmSubpage';
import { captionClass, CrmTable, usePaged } from '../../components/crm/CrmUi';
import { docColumns, useDocRows } from '../../components/crm/DocView';
import { EmptyState, useIsMobile } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { formatInr } from '../../lib/crm/format';
import { crmPath } from '../../lib/crm/paths';

export function CrmInvoicesPage() {
  const { state } = useCrm();
  const mobile = useIsMobile();
  const invoices = state.quotations.filter((q) => q.documentType === 'invoice');
  const { visible, more } = usePaged(invoices);
  const { rows, mobileRows } = useDocRows(visible);
  const now = new Date();
  const collected = state.payments
    .filter((p) => { const d = new Date(p.paidAt); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); })
    .reduce((sum, p) => sum + p.amount, 0);
  const total = <><span className={captionClass}>Collected this month</span><strong className="font-semibold tabular-nums">{formatInr(collected)}</strong></>;

  return (
    <CrmTabPage title="Invoices">
      <CrmTable label="Invoices" columns={docColumns('Invoice')} rows={rows} mobileRows={mobileRows}
        toolbar={mobile
          ? invoices.length > 0 && <p className="flex items-center justify-between gap-2">{total}</p>
          : <><h2 className="flex-1 text-base/[23px] font-semibold">Invoices</h2>{total}</>}
        empty={invoices.length ? undefined : (
          <EmptyState icon={<ReceiptText />} title="No invoices yet" description="Convert a quotation to an invoice once your customer accepts it."
            action={<Link to={crmPath('quotations')} className="ui-btn">View quotations</Link>} />
        )} />
      {more}
    </CrmTabPage>
  );
}
