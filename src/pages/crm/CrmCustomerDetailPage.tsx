import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ContactActions } from '../../components/crm/ContactActions';
import { CrmAvatar } from '../../components/crm/CrmAvatar';
import { useCrmCreateDrawer } from '../../components/crm/CrmCreateDrawer';
import { QuotationViewDrawer } from '../../components/crm/QuotationViewDrawer';
import {
  CrmPanel,
  CrmSectionHeading,
  CrmSubpage,
  crmSecondaryLinkClass,
} from '../../components/crm/CrmSubpage';
import { Button } from '../../components/ui/Button';
import { formatIndianPhone } from '../../lib/format-phone';
import { formatInr, formatRelativeDay, formatShortDate } from '../../lib/crm/format';
import { crmPath } from '../../lib/crm/paths';
import { useCrm } from '../../lib/crm/context';
import { DEAL_STAGE_LABELS } from '../../lib/crm/terminology';
import type { Activity, Quotation } from '../../lib/crm/types';

const DOC_STATUS_CLASS: Record<string, string> = {
  paid: 'bg-green-50 text-green-700',
  sent: 'bg-amber-50 text-amber-800',
  accepted: 'bg-green-50 text-green-700',
  draft: 'bg-slate-100 text-slate-700',
  cancelled: 'bg-red-50 text-red-700',
};

export function CrmCustomerDetailPage() {
  const { customerId } = useParams();
  const { openQuotation, openFollowUp, openSale, openPayment, openEditDocument } = useCrmCreateDrawer();
  const { state, customerById, logCall, addNote } = useCrm();
  const [note, setNote] = useState('');
  const [viewDocId, setViewDocId] = useState<string | null>(null);

  const customer = customerId ? customerById(customerId) : undefined;
  const activities = useMemo(
    () =>
      state.activities
        .filter((a) => a.customerId === customerId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.activities, customerId],
  );

  const customerDocs = useMemo(
    () =>
      state.quotations
        .filter((q) => q.customerId === customerId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.quotations, customerId],
  );

  const viewDoc = viewDocId ? customerDocs.find((d) => d.id === viewDocId) : undefined;

  const nextFollowUp = state.followUps
    .filter((f) => f.customerId === customerId && !f.completedAt)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];

  if (!customer) {
    return (
      <CrmSubpage backTo={crmPath('customers')} backLabel="Customers" title="Customer">
        <p className="text-sm text-muted">Customer not found.</p>
      </CrmSubpage>
    );
  }

  const id = customer.id;

  function saveNote() {
    if (!note.trim()) return;
    addNote(id, note.trim());
    setNote('');
  }

  const grouped = groupActivities(activities);
  const subtitle = [customer.company, formatIndianPhone(customer.mobile)].filter(Boolean).join(' · ');

  return (
    <CrmSubpage
      backTo={crmPath('customers')}
      backLabel="Customers"
      title={customer.name}
      description={subtitle || undefined}
      actions={
        <Link
          to={crmPath(`customers/${customer.id}/edit`)}
          className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-surface-2"
        >
          Edit details
        </Link>
      }
    >
      <QuotationViewDrawer
        open={viewDocId != null}
        doc={viewDoc ?? null}
        customer={customer}
        state={state}
        onClose={() => setViewDocId(null)}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:items-start">
        <CrmPanel className="lg:col-start-1 lg:row-start-1">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 gap-3">
              <CrmAvatar name={customer.name} className="!h-12 !w-12 text-base" />
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-ink">{customer.name}</p>
                {customer.company ? <p className="text-sm text-muted">{customer.company}</p> : null}
                <p className="mt-0.5 text-sm tabular-nums text-muted">{formatIndianPhone(customer.mobile)}</p>
              </div>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-2 text-sm sm:w-52">
              <div className="rounded-xl border border-line bg-paper px-3 py-2">
                <CrmSectionHeading>Status</CrmSectionHeading>
                <p className="mt-1 font-semibold text-ink">{DEAL_STAGE_LABELS[customer.status]}</p>
              </div>
              <div className="rounded-xl border border-line bg-paper px-3 py-2">
                <CrmSectionHeading>Follow-up</CrmSectionHeading>
                <p className="mt-1 font-semibold text-ink">
                  {nextFollowUp ? formatShortDate(nextFollowUp.dueAt) : '—'}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-4 border-t border-line pt-4">
            <ContactActions mobile={customer.mobile} name={customer.name} onCall={() => logCall(customer.id)} />
          </div>
        </CrmPanel>

        <aside className="lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <CrmPanel className="space-y-3 !p-4 sm:!p-5">
            <h2 className="font-display text-base font-semibold text-ink">Quick actions</h2>
            <button
              type="button"
              onClick={() => openQuotation(customer.id)}
              className="btn-gradient flex min-h-11 w-full items-center justify-center rounded-[10px] px-4 text-sm font-semibold"
            >
              Create quotation
            </button>
            <button type="button" onClick={() => openFollowUp(customer.id)} className={crmSecondaryLinkClass}>
              Add follow-up
            </button>
            <button
              type="button"
              onClick={() => openFollowUp(customer.id, { quickTomorrow: true })}
              className="w-full rounded-[10px] border border-dashed border-line px-4 py-2.5 text-sm text-muted hover:bg-surface-2"
            >
              Tomorrow 11 AM
            </button>
            <button type="button" onClick={() => openSale(customer.id)} className={crmSecondaryLinkClass}>
              Add sale
            </button>
            <button type="button" onClick={() => openPayment(customer.id)} className={crmSecondaryLinkClass}>
              Record payment
            </button>
            <hr className="border-line" />
            <textarea
              className="field min-h-[4.5rem] text-sm"
              placeholder="Quick note…"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button type="button" className="w-full" variant="secondary" onClick={saveNote} disabled={!note.trim()}>
              Save note
            </Button>
          </CrmPanel>
        </aside>

        <CrmPanel className="min-w-0 lg:col-start-1 lg:row-start-2">
          <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
            <section className="min-w-0 space-y-2">
              <CrmSectionHeading>Quotes & invoices</CrmSectionHeading>
              {customerDocs.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line py-6 text-center text-sm text-muted">
                  No documents yet.
                </p>
              ) : (
                <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
                  {customerDocs.slice(0, 8).map((q) => (
                    <CustomerDocRow
                      key={q.id}
                      doc={q}
                      onView={() => setViewDocId(q.id)}
                      onEdit={() => openEditDocument(q.id)}
                    />
                  ))}
                </ul>
              )}
            </section>

            <section className="min-w-0 space-y-2">
              <CrmSectionHeading>Activity</CrmSectionHeading>
              {activities.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line py-6 text-center text-sm text-muted">
                  Calls, notes, and payments show here.
                </p>
              ) : (
                <div className="max-h-[min(28rem,60vh)] space-y-3 overflow-y-auto pr-0.5 lg:max-h-none lg:overflow-visible">
                  {Object.entries(grouped).map(([day, rows]) => (
                    <div key={day}>
                      <p className="text-xs font-semibold text-muted">{day}</p>
                      <ul className="mt-1.5 divide-y divide-line rounded-xl border border-line bg-paper">
                        {rows.map((a) => (
                          <ActivityRow key={a.id} activity={a} />
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </CrmPanel>
      </div>
    </CrmSubpage>
  );
}

function CustomerDocRow({
  doc,
  onView,
  onEdit,
}: {
  doc: Quotation;
  onView: () => void;
  onEdit: () => void;
}) {
  const line =
    doc.lines.length > 1
      ? `${doc.lines.length} items · ${doc.lines[0]?.name ?? ''}`
      : (doc.lines[0]?.name ?? (doc.documentType === 'invoice' ? 'Invoice' : 'Quotation'));
  const canEdit = !(doc.documentType === 'invoice' && doc.status === 'paid');
  const statusLabel =
    doc.documentType === 'invoice' && doc.status === 'paid'
      ? 'Paid'
      : doc.documentType === 'invoice'
        ? 'Unpaid'
        : doc.status.charAt(0).toUpperCase() + doc.status.slice(1);

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm sm:flex-nowrap">
      <p className="w-20 shrink-0 font-semibold text-ink">{doc.number}</p>
      <p className="min-w-0 flex-1 truncate text-muted">{line}</p>
      <span
        className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize md:inline ${DOC_STATUS_CLASS[doc.status] ?? 'bg-slate-100 text-slate-700'}`}
      >
        {statusLabel}
      </span>
      <p className="hidden shrink-0 text-xs text-muted lg:inline">{formatShortDate(doc.createdAt)}</p>
      <p className="shrink-0 font-display text-sm font-bold tabular-nums">{formatInr(doc.total)}</p>
      <div className="flex shrink-0 gap-1">
        <Button type="button" variant="secondary" size="sm" onClick={onView}>
          View
        </Button>
        {canEdit ? (
          <Button type="button" variant="secondary" size="sm" onClick={onEdit}>
            Edit
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function ActivityRow({ activity: a }: { activity: Activity }) {
  const amountInTitle = a.amount != null && a.title.includes('₹');

  return (
    <li className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
      <div className="min-w-0">
        <p className="font-medium leading-snug text-ink">{a.title}</p>
        {a.detail ? <p className="mt-0.5 text-xs text-muted">{a.detail}</p> : null}
      </div>
      {a.amount != null && !amountInTitle ? (
        <p className="shrink-0 font-semibold tabular-nums text-ink">{formatInr(a.amount)}</p>
      ) : null}
    </li>
  );
}

function groupActivities(activities: Activity[]): Record<string, Activity[]> {
  const out: Record<string, Activity[]> = {};
  for (const a of activities) {
    const key = formatRelativeDay(a.createdAt);
    if (!out[key]) out[key] = [];
    out[key].push(a);
  }
  return out;
}