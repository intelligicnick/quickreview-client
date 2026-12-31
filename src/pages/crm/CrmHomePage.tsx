import { useState } from 'react';
import { Ellipsis, FileText, IndianRupee, Plus, ReceiptText, RefreshCw, Search, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CommerceSyncBanner, syncSummary } from '../../components/crm/CommerceSyncBanner';
import { useCrmActions } from '../../components/crm/CrmActions';
import { CrmNotice } from '../../components/crm/CrmNotice';
import { captionClass, ContactIcons, CrmList, CrmSection, CustomerCell, DocPill, IconTile, linkClass, QuietEmpty, stackClass, StagePill } from '../../components/crm/CrmUi';
import { DocActions } from '../../components/crm/DocView';
import { FollowUpHeading, FollowUpItem, followUpMessage } from '../../components/crm/FollowUpItem';
import { QuickAddSheet } from '../../components/crm/QuickAddSheet';
import { Button, IconButton, ListRow, MobileHeader, Panel, SplitLayout, StatTile, useIsMobile } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { formatDayMonth, formatInr, formatRelativeDay, formatShortDate } from '../../lib/crm/format';
import { crmPath, customerPath } from '../../lib/crm/paths';
import { crmSummary, docTitle, isOpenQuote } from '../../lib/crm/view';
import { formatIndianPhone } from '../../lib/format-phone';
import { initialsFromName } from '../../lib/initials';

const lowerDay = (iso: string) => {
  const day = formatRelativeDay(iso);
  return ['Today', 'Tomorrow', 'Yesterday'].includes(day) ? day.toLowerCase() : formatDayMonth(iso);
};

export function CrmHomePage() {
  const { state, customerById } = useCrm();
  const { openCustomer, openFollowUp, viewDoc } = useCrmActions();
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const [adding, setAdding] = useState(false);
  const s = crmSummary(state);
  const next = s.followUps.find((f) => customerById(f.customerId));
  const nextCustomer = next && customerById(next.customerId);
  const customers = state.customers.slice(0, 4);
  const recent = [...s.quotes].sort((a, b) => Number(isOpenQuote(b)) - Number(isOpenQuote(a)) || b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const go = (seg: string) => navigate(crmPath(seg));

  const noFollowUps = (
    <div className="flex flex-wrap items-center gap-3 px-4 py-4 md:px-5">
      <p className="flex-1 text-muted">Nothing scheduled.</p>
      {state.customers.length > 0 && <Button variant="secondary" onClick={() => openFollowUp()}>Add follow-up</Button>}
    </div>
  );
  const noCustomers = (
    <div className="flex flex-col items-start gap-3 px-4 py-4 md:px-5">
      <p className="text-muted">Add customers to send quotations and invoices.</p>
      <Button variant="secondary" onClick={openCustomer}>Add customer</Button>
    </div>
  );
  const allFollowUps = <Link to={crmPath('follow-ups')} className={linkClass}>All follow-ups</Link>;

  if (mobile) {
    return (
      <div>
        <MobileHeader title="CRM" actions={<>
          <IconButton variant="ghost" aria-label="Search CRM" onClick={() => go('search')}><Search aria-hidden /></IconButton>
          <button type="button" aria-label="Add new" onClick={() => setAdding(true)}
            className="mr-2 grid size-11 shrink-0 place-items-center rounded-lg bg-brand text-white active:bg-brand-dark">
            <Plus size={20} aria-hidden />
          </button>
        </>} />
        <div className={stackClass}>
          <CrmNotice />
          <div className="grid grid-cols-2 gap-2">
            <StatTile tone="purple" icon={<FileText />} label="Open quotes" value={formatInr(s.openQuotesValue)}
              helper={s.openQuotes.length ? `${s.openQuotes.length} waiting` : 'None waiting'} onClick={() => go('quotations')} />
            <StatTile tone="amber" icon={<IndianRupee />} label="Sales due" value={formatInr(s.salesDue)}
              helper="Not fully paid" onClick={() => go('sales?filter=pending')} />
            <StatTile tone="blue" icon={<ReceiptText />} label="Unpaid invoices" value={formatInr(s.unpaidValue)}
              helper={s.unpaid.length ? `${s.unpaid.length} due` : 'None due'} onClick={() => go('invoices')} />
            <StatTile tone="green" icon={<Users />} label="Customers" value={state.customers.length} onClick={() => go('customers')} />
          </div>
          <CrmSection title="Up next" action={allFollowUps}>
            {next && nextCustomer ? (
              <div className="flex items-center gap-2 py-3 pr-2 pl-4">
                <CustomerCell customer={nextCustomer} className="flex-1" detail={`${next.reason || 'Follow-up'}, ${lowerDay(next.dueAt)}`} />
                <ContactIcons customer={nextCustomer} message={followUpMessage(next, nextCustomer)} />
              </div>
            ) : noFollowUps}
          </CrmSection>
          <CrmSection title="Customers">
            {customers.length ? (
              <CrmList>
                {customers.map((c) => (
                  <ListRow key={c.id} to={customerPath(c.id)} leading={initialsFromName(c.name)} title={c.name}
                    subtitle={c.company || formatIndianPhone(c.mobile)} trailing={<StagePill stage={c.status} />} />
                ))}
                {state.customers.length > customers.length && <ListRow to={crmPath('customers')} title={`View all ${state.customers.length} customers`} />}
              </CrmList>
            ) : noCustomers}
          </CrmSection>
          <Panel flush>
            <CrmList label="CRM sections">
              <ListRow to={crmPath('quotations')} leading={<IconTile><FileText /></IconTile>} title="Quotations"
                subtitle={s.quotes.length ? `${s.openQuotes.length} open` : 'None yet'} />
              <ListRow to={crmPath('invoices')} leading={<IconTile><ReceiptText /></IconTile>} title="Invoices"
                subtitle={!s.invoices.length ? 'None yet' : s.unpaid.length ? `${s.unpaid.length} unpaid` : 'All paid'} />
              <ListRow to={crmPath('products')} leading={<IconTile><RefreshCw /></IconTile>} title="QuickPick catalogue"
                subtitle={syncSummary(state.commerceSync, true)} />
              <ListRow to={crmPath('more')} leading={<IconTile><Ellipsis /></IconTile>} title="More in CRM"
                subtitle="Sales, reports, team and settings" />
            </CrmList>
          </Panel>
        </div>
        <QuickAddSheet open={adding} onClose={() => setAdding(false)} />
      </div>
    );
  }

  return (
    <div className={stackClass}>
      <CrmNotice />
      <SplitLayout aside={<>
        <Panel flush title="Customers" action={<Link to={crmPath('customers')} className={linkClass}>View all</Link>}>
          {customers.length ? (
            <ul className="divide-y divide-line">
              {customers.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <CustomerCell customer={c} detail={c.company || formatIndianPhone(c.mobile)} className="flex-1" />
                  <ContactIcons customer={c} />
                </li>
              ))}
            </ul>
          ) : noCustomers}
        </Panel>
        <CommerceSyncBanner />
      </>}>
        <Panel flush title="Up next" action={allFollowUps}>
          {next && nextCustomer ? (
            <>
              <FollowUpHeading iso={next.dueAt} as="p" />
              <ul><FollowUpItem followUp={next} customer={nextCustomer} /></ul>
            </>
          ) : noFollowUps}
        </Panel>
        <Panel flush title="Recent quotations" action={<Link to={crmPath('quotations')} className={linkClass}>View all</Link>}>
          {recent.length ? (
            <ul className="divide-y divide-line">
              {recent.map((doc) => {
                const c = customerById(doc.customerId);
                if (!c) return null;
                return (
                  <li key={doc.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                    <button type="button" onClick={() => viewDoc(doc.id)} className="group flex min-w-0 flex-[1_1_200px] items-center gap-3 text-left">
                      <IconTile blue><FileText /></IconTile>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold group-hover:underline">{doc.number} · {docTitle(doc)}</span>
                        <span className={`block ${captionClass}`}>{c.name} · {formatShortDate(doc.createdAt)}</span>
                      </span>
                    </button>
                    <DocPill doc={doc} />
                    <span className="text-[15px]/[22px] font-semibold tabular-nums">{formatInr(doc.total)}</span>
                    <DocActions doc={doc} customer={c} ghost />
                  </li>
                );
              })}
            </ul>
          ) : <QuietEmpty>Quotations you create will be listed here.</QuietEmpty>}
        </Panel>
      </SplitLayout>
    </div>
  );
}
