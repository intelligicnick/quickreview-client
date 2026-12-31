import type { CSSProperties } from 'react';
import { Download, FileX, IndianRupee, MessageCircle, Pencil, Phone, Undo2 } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCrm } from '../../lib/crm/context';
import { formatInr, formatShortDate } from '../../lib/crm/format';
import { downloadDocumentPdf } from '../../lib/crm/invoice-pdf';
import { crmPath, docPath } from '../../lib/crm/paths';
import type { Customer, Quotation } from '../../lib/crm/types';
import { canEditDoc, docMessage, docStatusLabel, docTitle, isOpenQuote, isUnpaidInvoice, joinParts, sourceQuote } from '../../lib/crm/view';
import { telHref, whatsAppHref } from '../../lib/crm/whatsapp';
import { Button, Dialog, EmptyState, ListRow, MobileActionBar, MobileHeader, useIsMobile } from '../ui';
import { useCrmActions } from './CrmActions';
import { CrmNotice } from './CrmNotice';
import { btnIcon, CallLink, captionClass, CustomerCell, DocPill, stackClass, WhatsAppLink } from './CrmUi';
import { QuotationPreview } from './QuotationPreview';
import { RowMenu, type MenuItem } from './RowMenu';

function usePdf() {
  const { state } = useCrm();
  return (doc: Quotation, customer: Customer) =>
    downloadDocumentPdf(doc, customer, state.profile, { sourceQuoteNumber: sourceQuote(state, doc)?.number });
}

/** The next step for a document, if there is one. */
function useNextStep(doc: Quotation) {
  const { confirm } = useCrmActions();
  if (isOpenQuote(doc)) return { label: 'Convert to invoice', run: () => confirm('convert', doc) };
  if (isUnpaidInvoice(doc)) return { label: 'Record payment', run: () => confirm('pay', doc) };
  return null;
}

export function DocActions({ doc, customer, ghost }: { doc: Quotation; customer: Customer; ghost?: boolean }) {
  const { logCall } = useCrm();
  const { openEditDocument, confirm } = useCrmActions();
  const pdf = usePdf();
  const next = useNextStep(doc);
  const items: MenuItem[] = [
    ...(canEditDoc(doc) ? [{ label: 'Edit', icon: <Pencil aria-hidden />, onSelect: () => openEditDocument(doc.id) }] : []),
    { label: 'Download PDF', icon: <Download aria-hidden />, onSelect: () => pdf(doc, customer) },
    { label: 'Call customer', icon: <Phone aria-hidden />, href: telHref(customer.mobile), onSelect: () => logCall(customer.id) },
    { label: 'Send on WhatsApp', icon: <MessageCircle aria-hidden />, href: whatsAppHref(customer.mobile, docMessage(doc, customer)), external: true },
    ...(doc.documentType === 'invoice' && doc.status === 'paid'
      ? [{ label: 'Undo payment', icon: <Undo2 aria-hidden />, onSelect: () => confirm('reopen', doc) }] : []),
  ];
  return (
    <div className="flex items-center justify-end gap-1.5">
      {next && <Button variant="secondary" className="whitespace-nowrap" onClick={next.run}>{next.label}</Button>}
      <RowMenu label={`More actions for ${doc.number}`} items={items} ghost={ghost} />
    </div>
  );
}

export const docColumns = (kind: string) => [
  { label: kind, width: '24%' }, { label: 'Customer', width: '22%' }, { label: 'Date', width: '12%' },
  { label: 'Status', width: '10%' }, { label: 'Amount', width: '11%', right: true }, { label: 'Actions', width: '21%', right: true },
];

export function useDocRows(docs: Quotation[]) {
  const { state, customerById } = useCrm();
  const { viewDoc } = useCrmActions();
  const pairs = docs.flatMap((doc) => {
    const customer = customerById(doc.customerId);
    return customer ? [{ doc, customer }] : [];
  });
  return {
    rows: pairs.map(({ doc, customer }) => {
      const source = sourceQuote(state, doc);
      return (
        <tr key={doc.id}>
          <td>
            <button type="button" onClick={() => viewDoc(doc.id)} className="font-semibold text-brand hover:underline">{doc.number}</button>
            <p className={captionClass}>{joinParts([docTitle(doc), source && `from ${source.number}`], ', ')}</p>
          </td>
          <td><CustomerCell customer={customer} size="sm" /></td>
          <td className="whitespace-nowrap">{formatShortDate(doc.createdAt)}</td>
          <td><DocPill doc={doc} /></td>
          <td className="text-right"><strong>{formatInr(doc.total)}</strong></td>
          <td><DocActions doc={doc} customer={customer} /></td>
        </tr>
      );
    }),
    mobileRows: pairs.map(({ doc, customer }) => (
      <ListRow key={doc.id} onClick={() => viewDoc(doc.id)} title={customer.name}
        subtitle={joinParts([doc.number, docTitle(doc)])} trailing={<DocAmount doc={doc} />} />
    )),
  };
}

export function DocAmount({ doc }: { doc: Quotation }) {
  return (
    <span className="flex flex-col items-end gap-1">
      <span className="font-semibold text-ink tabular-nums">{formatInr(doc.total)}</span>
      <DocPill doc={doc} />
    </span>
  );
}

/** Document opened by `?doc=<id>`: a drawer on desktop, a full page on phones. */
export function DocView({ id }: { id: string }) {
  const { state, customerById } = useCrm();
  const location = useLocation();
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const doc = state.quotations.find((q) => q.id === id);
  const customer = doc && customerById(doc.customerId);

  function close() {
    if ((location.state as { inApp?: boolean } | null)?.inApp) { navigate(-1); return; }
    const params = new URLSearchParams(location.search);
    params.delete('doc');
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
  }

  if (doc && customer) return <DocDetails doc={doc} customer={customer} onClose={close} />;
  const missing = <EmptyState icon={<FileX />} title="Document not found" description="It may have been removed, or the link is wrong."
    action={<Link to={crmPath('quotations')} className="ui-btn">View quotations</Link>} />;
  return mobile
    ? <div><MobileHeader title="Document" onBack={close} />{missing}</div>
    : <Dialog open variant="side" title="Document" onClose={close}>{missing}</Dialog>;
}

function DocDetails({ doc, customer, onClose }: { doc: Quotation; customer: Customer; onClose: () => void }) {
  const { state, logCall } = useCrm();
  const { openEditDocument, confirm } = useCrmActions();
  const mobile = useIsMobile();
  const pdf = usePdf();
  const next = useNextStep(doc);
  const invoice = doc.documentType === 'invoice';
  const message = docMessage(doc, customer);
  const linked = invoice ? undefined : state.quotations.find((q) => q.sourceQuotationId === doc.id);
  const paid = invoice && doc.status === 'paid';
  const icon = invoice ? <IndianRupee aria-hidden /> : null;

  const primary = next ? <Button onClick={next.run}>{icon}{next.label}</Button>
    : linked ? <Link to={docPath(linked)} className="ui-btn ui-btn-primary">View invoice</Link>
    : paid ? <Button variant="secondary" onClick={() => confirm('reopen', doc)}><Undo2 aria-hidden />Undo payment</Button>
    : null;

  if (mobile) {
    return (
      <div>
        <MobileHeader title={doc.number} subtitle={docStatusLabel(doc)} onBack={onClose} />
        <div className={stackClass}>
          <CrmNotice docId={doc.id} />
          <QuotationPreview state={state} doc={doc} customer={customer} showStatus={invoice} />
          <div className="flex gap-2 [&>*]:min-w-0 [&>*]:flex-1">
            {canEditDoc(doc) && <Button variant="secondary" className="crm-tight" onClick={() => openEditDocument(doc.id)}><Pencil aria-hidden />Edit</Button>}
            <Button variant="secondary" className="crm-tight" aria-label="Download PDF" onClick={() => pdf(doc, customer)}><Download aria-hidden />PDF</Button>
            {!invoice && <CallLink customer={customer} className="crm-tall crm-tight" />}
          </div>
        </div>
        <MobileActionBar hideNav>
          {primary ? (
            <>
              <a href={whatsAppHref(customer.mobile, message)} target="_blank" rel="noreferrer" aria-label="Send on WhatsApp"
                className="grid size-12 shrink-0 place-items-center rounded-lg border border-(--color-control-border) bg-white text-green-700">
                <MessageCircle size={20} aria-hidden />
              </a>
              {primary}
            </>
          ) : <WhatsAppLink customer={customer} message={message} />}
        </MobileActionBar>
      </div>
    );
  }

  return (
    <div className="crm-doc-drawer contents" style={{ '--crm-drawer-width': invoice ? '620px' : '700px' } as CSSProperties}>
      <Dialog open variant="side" title={doc.number} description={`${docTitle(doc)} · ${docStatusLabel(doc)}`} onClose={onClose}
        footer={<>
          {!invoice && (
            <a href={telHref(customer.mobile)} onClick={() => logCall(customer.id)} aria-label={`Call ${customer.name}`} title="Call"
              className="grid size-9 shrink-0 place-items-center rounded-lg border border-(--color-control-border) bg-white text-body hover:bg-paper">
              <Phone aria-hidden className={btnIcon} />
            </a>
          )}
          {canEditDoc(doc) && <Button variant="secondary" onClick={() => openEditDocument(doc.id)}><Pencil aria-hidden />Edit</Button>}
          <Button variant="secondary" onClick={() => pdf(doc, customer)}><Download aria-hidden />Download PDF</Button>
          <WhatsAppLink customer={customer} message={message} />
          {primary}
        </>}>
        <div className="flex flex-col gap-5">
          <CrmNotice docId={doc.id} />
          <QuotationPreview state={state} doc={doc} customer={customer} />
        </div>
      </Dialog>
    </div>
  );
}
