import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CommerceSyncBanner } from '../../components/crm/CommerceSyncBanner';
import { CustomerCard } from '../../components/crm/CustomerCard';
import { DocCard } from '../../components/crm/DocCard';
import { QuotationViewDrawer } from '../../components/crm/QuotationViewDrawer';
import { StatTile } from '../../components/ui/StatTile';
import { formatInr, isToday, pendingAmount } from '../../lib/crm/format';
import { crmPath } from '../../lib/crm/paths';
import { useCrmCreateDrawer } from '../../components/crm/CrmCreateDrawer';
import { useCrm } from '../../lib/crm/context';

export function CrmHomePage() {
  const navigate = useNavigate();
  const { openEditDocument } = useCrmCreateDrawer();
  const { state, customerById, logCall, convertQuotationToInvoice } = useCrm();
  const [viewQuoteId, setViewQuoteId] = useState<string | null>(null);
  const viewDoc = viewQuoteId
    ? state.quotations.find((q) => q.id === viewQuoteId && q.documentType === 'quotation')
    : undefined;
  const viewCustomer = viewDoc ? customerById(viewDoc.customerId) : undefined;
  const customers = state.customers.length;
  const interestedCount = state.customers.filter((c) => c.status === 'interested').length;
  const quotedCount = state.customers.filter((c) => c.status === 'quotation').length;
  const quotes = state.quotations.filter((q) => q.documentType === 'quotation');
  const invoices = state.quotations.filter((q) => q.documentType === 'invoice');
  const unpaidInvoices = invoices.filter((i) => i.status !== 'paid');
  const openQuotes = quotes.filter((q) => q.status === 'sent' || q.status === 'draft');
  const openQuotesValue = openQuotes.reduce((sum, q) => sum + q.total, 0);
  const unpaidInvoiceTotal = unpaidInvoices.reduce((sum, i) => sum + i.total, 0);
  const salesPending = state.sales.reduce((sum, s) => sum + pendingAmount(s), 0);
  const dueToday = state.followUps.filter((f) => !f.completedAt && isToday(f.dueAt));
  const openFollowUpCount = state.followUps.filter((f) => !f.completedAt).length;
  const nextFollowUp = state.followUps
    .filter((f) => !f.completedAt)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];

  const recentCustomers = state.customers.slice(0, 4);
  const recentQuotes = openQuotes.slice(0, 4);

  const nextByCustomer = new Map<string, (typeof state.followUps)[0]>();
  for (const fu of state.followUps) {
    if (fu.completedAt) continue;
    const prev = nextByCustomer.get(fu.customerId);
    if (!prev || new Date(fu.dueAt) < new Date(prev.dueAt)) nextByCustomer.set(fu.customerId, fu);
  }

  return (
    <div className="space-y-3">
      <QuotationViewDrawer
        open={viewQuoteId != null}
        doc={viewDoc ?? null}
        customer={viewCustomer}
        state={state}
        onClose={() => setViewQuoteId(null)}
      />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatTile
          compact
          label="Customers"
          value={customers}
          helper={customers === 0 ? 'View all' : `${interestedCount} interested · ${quotedCount} quoted`}
          onClick={() => navigate(crmPath('customers'))}
        />
        <StatTile
          compact
          label="Open quotes"
          value={formatInr(openQuotesValue)}
          helper={`${openQuotes.length} open`}
          onClick={() => navigate(crmPath('quotations'))}
        />
        <StatTile
          compact
          label="Unpaid inv."
          value={formatInr(unpaidInvoiceTotal)}
          helper={`${unpaidInvoices.length} due`}
          onClick={() => navigate(crmPath('invoices'))}
        />
        <StatTile
          compact
          label="Sales due"
          value={formatInr(salesPending)}
          helper="Not fully paid"
          onClick={() => navigate(crmPath('sales'))}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Link
          to={crmPath('follow-ups')}
          className="rounded-xl border border-line bg-white p-2.5 hover:border-brand/30"
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Follow-ups</p>
          <p className="mt-1 font-display text-xl font-semibold tabular-nums">{openFollowUpCount}</p>
          <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted">
            {dueToday.length > 0 ? `${dueToday.length} due today` : 'Scheduled reminders'}
          </p>
        </Link>
        <Link
          to={crmPath('follow-ups')}
          className="rounded-xl border border-line bg-white p-2.5 hover:border-brand/30"
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Up next</p>
          {nextFollowUp ? (
            <>
              <p className="mt-1 line-clamp-1 text-sm font-semibold text-ink">
                {nextFollowUp.reason || 'Follow-up'}
              </p>
              <p className="text-[10px] text-muted">
                {new Date(nextFollowUp.dueAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-muted">Nothing scheduled</p>
          )}
        </Link>
      </div>

      <CommerceSyncBanner />

      {recentQuotes.length > 0 ? (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Recent quotations</h2>
            <Link to={crmPath('quotations')} className="text-xs font-semibold text-brand">
              View all
            </Link>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {recentQuotes.map((doc) => {
              const customer = customerById(doc.customerId);
              if (!customer) return null;
              return (
                <li key={doc.id}>
                  <DocCard
                    compact
                    doc={doc}
                    customer={customer}
                    profile={state.profile}
                    onViewQuote={() => setViewQuoteId(doc.id)}
                    onEdit={() => openEditDocument(doc.id)}
                    onConvert={() => convertQuotationToInvoice(doc.id)}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Customers</h2>
          <Link to={crmPath('customers')} className="text-xs font-semibold text-brand">
            View all
          </Link>
        </div>
        {recentCustomers.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line py-6 text-center text-sm text-muted">
            Add customers to send quotes and invoices.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {recentCustomers.map((c) => (
              <li key={c.id}>
                <CustomerCard
                  compact
                  customer={c}
                  nextFollowUp={nextByCustomer.get(c.id)}
                  onCall={() => logCall(c.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}