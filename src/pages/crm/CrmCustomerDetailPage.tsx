import { useState } from 'react';
import { CalendarCheck, CalendarClock, Check, CircleCheck, FileText, History, IndianRupee, MessageCircle, NotebookPen, Pencil, Phone, Plus, ReceiptText, ShoppingBag, UserPlus, type LucideIcon } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCrmActions } from '../../components/crm/CrmActions';
import { useUnsavedGuard } from '../../components/crm/CrmForm';
import { CrmNotice } from '../../components/crm/CrmNotice';
import { BackLink, CustomerNotFound } from '../../components/crm/CrmSubpage';
import { btnIcon, captionClass, ContactLinks, CrmAvatar, CrmList, CrmSection, DocPill, IconTile, QuietEmpty, stackClass, StagePill, TextAreaField, usePaged } from '../../components/crm/CrmUi';
import { DocActions, DocAmount } from '../../components/crm/DocView';
import { Button, IconButton, ListRow, MobileActionBar, MobileHeader, Panel, SplitLayout, StatTile, useIsMobile } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { formatFollowUpTime, formatInr, formatRelativeDay, formatShortDate, plural } from '../../lib/crm/format';
import { crmPath, customerPath } from '../../lib/crm/paths';
import { DEAL_STAGE_LABELS } from '../../lib/crm/terminology';
import type { Activity, ActivityKind, Customer } from '../../lib/crm/types';
import { customerMoney, docTitle, joinParts, openFollowUps } from '../../lib/crm/view';
import { formatIndianPhone } from '../../lib/format-phone';

const ICONS: Record<ActivityKind, LucideIcon> = {
  enquiry: UserPlus, note: NotebookPen, call: Phone, follow_up: CalendarClock,
  quotation: FileText, sale: ReceiptText, payment: IndianRupee, whatsapp: MessageCircle,
};

/** The amount sits on the right, so drop the copy the store writes into the text. */
function activityText(a: Activity) {
  if (a.amount == null || a.kind === 'note') return { title: a.title, detail: a.detail };
  const money = `₹${a.amount.toLocaleString('en-IN')}`;
  const title = a.title.endsWith(money) ? a.title.slice(0, -money.length).replace(/[\s·]+$/, '') || a.title : a.title;
  return { title, detail: a.detail === money ? undefined : a.detail };
}

export function CrmCustomerDetailPage() {
  const { customerId = '' } = useParams();
  const customer = useCrm().customerById(customerId);
  return customer ? <CustomerDetail key={customer.id} customer={customer} /> : <CustomerNotFound />;
}

function CustomerDetail({ customer }: { customer: Customer }) {
  const { state, addNote, completeFollowUp } = useCrm();
  const a = useCrmActions();
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const [note, setNote] = useState('');
  useUnsavedGuard(Boolean(note.trim()));

  const id = customer.id;
  const money = customerMoney(state, id);
  const activities = state.activities.filter((x) => x.customerId === id).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const docs = state.quotations.filter((q) => q.customerId === id).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const next = openFollowUps(state).find((f) => f.customerId === id);
  const { visible, more } = usePaged(activities, 20);
  const editPath = `${customerPath(id)}/edit`;
  const nextText = next ? joinParts([formatFollowUpTime(next.dueAt), next.reason]) : 'Nothing scheduled';

  const markDone = () => {
    if (!next) return;
    completeFollowUp(next.id);
    a.notify({ text: 'Follow-up marked as done.' });
  };

  const activity = (
    <CrmSection title="Activity">
      {activities.length ? (
        <ul className="divide-y divide-line">
          {visible.map((x) => {
            const Icon = ICONS[x.kind] ?? History;
            const { title, detail } = activityText(x);
            return (
              <li key={x.id} className="flex items-center gap-3 px-4 py-3 md:px-5">
                <IconTile small><Icon /></IconTile>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold whitespace-pre-line">{title}</p>
                  <p className={captionClass}>{joinParts([formatRelativeDay(x.createdAt), detail])}</p>
                </div>
                {x.amount != null && <p className="shrink-0 font-semibold tabular-nums">{formatInr(x.amount)}</p>}
              </li>
            );
          })}
        </ul>
      ) : <QuietEmpty>Calls, notes and payments show here.</QuietEmpty>}
      {more}
    </CrmSection>
  );

  const details = [['Email', customer.email], ['Customer type', customer.customerType]].filter(([, v]) => v);
  const info = details.length > 0 && (
    <Panel className="crm-snug" title="Details">
      <dl className="flex flex-col gap-2">
        {details.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="min-w-0 text-right [overflow-wrap:anywhere]">{v}</dd></div>)}
      </dl>
    </Panel>
  );

  if (mobile) {
    return (
      <div>
        <MobileHeader title={customer.name} subtitle={joinParts([customer.company, DEAL_STAGE_LABELS[customer.status]])} back={crmPath('customers')}
          actions={<IconButton variant="ghost" aria-label="Edit details" onClick={() => navigate(editPath)}><Pencil aria-hidden /></IconButton>} />
        <div className={stackClass}>
          <CrmNotice />
          <div className="grid grid-cols-2 gap-2"><ContactLinks customer={customer} className="crm-tall" /></div>
          <div className="grid grid-cols-2 gap-2">
            <StatTile tone="green" icon={<CircleCheck />} label="Received" value={formatInr(money.received)} helper={`of ${formatInr(money.total)}`} />
            <StatTile tone="amber" icon={<IndianRupee />} label="Still due" value={formatInr(money.due)} />
          </div>
          <Panel flush>
            <div className="flex items-center gap-3 px-4 py-3">
              {next ? (
                <button type="button" className="min-h-11 min-w-0 flex-1 text-left" onClick={() => a.openFollowUp(id, { rescheduleId: next.id })}>
                  <span className="block font-semibold">Next follow-up</span>
                  <span className={`block ${captionClass}`}>{nextText}</span>
                  <span className="block text-[13px]/[19px] font-semibold text-brand">Move</span>
                </button>
              ) : (
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">Next follow-up</p>
                  <p className={captionClass}>{nextText}</p>
                </div>
              )}
              {next
                ? <Button size="sm" variant="secondary" onClick={markDone}><Check aria-hidden />Done</Button>
                : <Button size="sm" variant="secondary" onClick={() => a.openFollowUp(id, { quickTomorrow: true })}><CalendarCheck aria-hidden />Tomorrow, 11 am</Button>}
            </div>
          </Panel>
          {activity}
          {docs.length > 0 && (
            <CrmSection title="Quotes and invoices">
              <CrmList>
                {docs.map((d) => <ListRow key={d.id} onClick={() => a.viewDoc(d.id)} title={d.number} subtitle={docTitle(d)} trailing={<DocAmount doc={d} />} />)}
              </CrmList>
            </CrmSection>
          )}
          <Panel flush>
            <CrmList>
              <ListRow leading={<IconTile><IndianRupee /></IconTile>} title="Record payment" onClick={() => a.openPayment(id)} />
              <ListRow leading={<IconTile><Plus /></IconTile>} title="Add sale" onClick={() => a.openSale(id)} />
              <ListRow leading={<IconTile><NotebookPen /></IconTile>} title="Add note" onClick={() => a.openNote(id)} />
            </CrmList>
          </Panel>
          {info}
        </div>
        <MobileActionBar hideNav><Button onClick={() => a.openQuotation(id)}><Plus aria-hidden />Create quotation</Button></MobileActionBar>
      </div>
    );
  }

  return (
    <div className={stackClass}>
      <BackLink to={crmPath('customers')} label="Customers" />
      <header className="flex flex-wrap items-center gap-4">
        <CrmAvatar name={customer.name} size="lg" />
        <div className="min-w-0 flex-[1_1_260px]">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl/8 font-semibold tracking-[-0.02em]">{customer.name}</h1>
            <StagePill stage={customer.status} />
          </div>
          <p className="text-muted">{joinParts([customer.company, formatIndianPhone(customer.mobile)])}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ContactLinks customer={customer} />
          <Link to={editPath} className="ui-btn"><Pencil aria-hidden className={btnIcon} />Edit details</Link>
          <Button onClick={() => a.openQuotation(id)}><Plus aria-hidden />Create quotation</Button>
        </div>
      </header>
      <CrmNotice />
      <div className="grid grid-cols-3 gap-2">
        <StatTile tone="blue" icon={<ShoppingBag />} label="Total sales" value={formatInr(money.total)} helper={plural(money.orders, 'order')} />
        <StatTile tone="green" icon={<CircleCheck />} label="Received" value={formatInr(money.received)} helper={plural(money.payments, 'payment')} />
        <StatTile tone="amber" icon={<IndianRupee />} label="Still due" value={formatInr(money.due)}
          helper={money.due > 0 ? 'Record a payment when it arrives' : 'Nothing due'} />
      </div>
      <SplitLayout aside={<>
        <Panel className="crm-snug" title="Next follow-up" subtitle={nextText}>
          <div className="flex flex-wrap items-center gap-2">
            {next ? <>
              <Button variant="secondary" onClick={markDone}><Check aria-hidden />Done</Button>
              <Button variant="secondary" onClick={() => a.openFollowUp(id, { rescheduleId: next.id })}><CalendarClock aria-hidden />Move</Button>
              <Button variant="ghost" onClick={() => a.openFollowUp(id)}>Add another</Button>
            </> : <>
              <Button variant="secondary" onClick={() => a.openFollowUp(id, { quickTomorrow: true })}><CalendarCheck aria-hidden />Tomorrow, 11 am</Button>
              <Button variant="ghost" onClick={() => a.openFollowUp(id)}>Pick a time</Button>
            </>}
          </div>
        </Panel>
        <Panel className="crm-snug" title="Record">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="flex-1 whitespace-nowrap" onClick={() => a.openSale(id)}><Plus aria-hidden />Add sale</Button>
            <Button variant="secondary" className="flex-1 whitespace-nowrap" onClick={() => a.openPayment(id)}><IndianRupee aria-hidden />Record payment</Button>
          </div>
        </Panel>
        <Panel>
          <form className="flex flex-col gap-4" onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            addNote(id, note.trim());
            setNote('');
            a.notify({ text: 'Note saved.' });
          }}>
            <TextAreaField label="Quick note" placeholder="What did you talk about?" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button type="submit" variant="secondary" className="self-end" disabled={!note.trim()}>Save note</Button>
          </form>
        </Panel>
        {info}
      </>}>
        {activity}
        {docs.length ? (
          <Panel flush title="Quotes and invoices">
            <ul className="divide-y divide-line">
              {docs.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <button type="button" onClick={() => a.viewDoc(d.id)} className="group flex min-w-0 flex-[1_1_180px] items-center gap-3 text-left">
                    <IconTile small>{d.documentType === 'invoice' ? <ReceiptText /> : <FileText />}</IconTile>
                    <span className="min-w-0">
                      <span className="block font-semibold group-hover:underline">{d.number} · {docTitle(d)}</span>
                      <span className={`block ${captionClass}`}>{formatShortDate(d.createdAt)}</span>
                    </span>
                  </button>
                  <DocPill doc={d} />
                  <span className="font-semibold tabular-nums">{formatInr(d.total)}</span>
                  <DocActions doc={d} customer={customer} ghost />
                </li>
              ))}
            </ul>
          </Panel>
        ) : (
          <section className="flex flex-col gap-1.5 rounded-xl border border-line bg-white p-5">
            <h2 className="text-base/[23px] font-semibold">Quotes and invoices</h2>
            <p className="text-muted">No documents yet. Quotations you create for {customer.name} will be listed here.</p>
          </section>
        )}
      </SplitLayout>
    </div>
  );
}
