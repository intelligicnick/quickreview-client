import { CalendarClock, Ellipsis, FileText, IndianRupee, LayoutDashboard, Plus, ReceiptText, Users } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCrm } from '../../lib/crm/context';
import { formatInr } from '../../lib/crm/format';
import { CRM_BASE, crmPath } from '../../lib/crm/paths';
import { crmSummary } from '../../lib/crm/view';
import { PageHeader } from '../PageHeader';
import { Button, StatTile, Tabs } from '../ui';
import { useCrmActions } from './CrmActions';

export const crmSegment = (pathname: string) => pathname.slice(CRM_BASE.length).replace(/^\/|\/$/g, '');

const TABS = ['', 'customers', 'quotations', 'invoices', 'follow-ups'];

/** Desktop header, summary tiles and tabs shared by the main CRM pages. */
export function CrmChrome() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { state } = useCrm();
  const a = useCrmActions();
  const s = crmSummary(state);
  const segment = crmSegment(pathname);
  const go = (seg: string) => navigate(crmPath(seg));

  return (
    <>
      <PageHeader title="CRM" description="Customers, quotations, invoices and follow-ups" actions={<>
        <Button variant="secondary" aria-label="Add customer" onClick={a.openCustomer}><Plus aria-hidden />Customer</Button>
        <Button variant="secondary" aria-label="Add sale" onClick={() => a.openSale()}><Plus aria-hidden />Sale</Button>
        <Button variant="secondary" aria-label="Add payment" onClick={() => a.openPayment()}><Plus aria-hidden />Payment</Button>
        <Button aria-label="Add quotation" onClick={() => a.openQuotation()}><Plus aria-hidden />Quotation</Button>
      </>} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatTile tone="green" icon={<Users />} label="Customers" value={state.customers.length} onClick={() => go('customers')} />
        <StatTile tone="purple" icon={<FileText />} label="Open quotes" value={formatInr(s.openQuotesValue)} onClick={() => go('quotations')} />
        <StatTile tone="blue" icon={<ReceiptText />} label="Unpaid invoices" value={formatInr(s.unpaidValue)} onClick={() => go('invoices')} />
        <StatTile tone="amber" icon={<IndianRupee />} label="Sales due" value={formatInr(s.salesDue)} onClick={() => go('sales?filter=pending')} />
      </div>
      <Tabs aria-label="CRM sections" className="max-xl:flex-wrap" value={TABS.includes(segment) ? segment : 'more'} onChange={go} items={[
        { id: '', label: 'Overview', icon: <LayoutDashboard /> },
        { id: 'customers', label: 'Customers', icon: <Users /> },
        { id: 'quotations', label: `Quotations (${s.openQuotes.length})`, icon: <FileText /> },
        { id: 'invoices', label: `Invoices (${s.unpaid.length})`, icon: <ReceiptText /> },
        { id: 'follow-ups', label: `Follow-ups (${s.followUps.length})`, icon: <CalendarClock /> },
        { id: 'more', label: 'More', icon: <Ellipsis /> },
      ]} />
    </>
  );
}
