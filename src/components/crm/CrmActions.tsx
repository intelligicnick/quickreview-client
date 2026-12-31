import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCrm } from '../../lib/crm/context';
import { formatInr, pendingAmount } from '../../lib/crm/format';
import { crmPath, customerPath, docPath, newDocPath, newSalePath } from '../../lib/crm/paths';
import type { Quotation } from '../../lib/crm/types';
import { ConfirmDialog, useIsMobile } from '../ui';
import { CrmFormDialog } from './CrmForm';
import { AddCustomerForm } from './forms/AddCustomerForm';
import { AddFollowUpForm } from './forms/AddFollowUpForm';
import { AddNoteForm } from './forms/AddNoteForm';
import { AddPaymentForm } from './forms/AddPaymentForm';

export type Notice = { text: string; action?: { label: string; to: string }; docId?: string };
type FollowUpOpts = { quickTomorrow?: boolean; rescheduleId?: string };

type Active =
  | { type: 'customer' }
  | ({ type: 'followUp'; customerId?: string } & FollowUpOpts)
  | { type: 'payment'; customerId?: string; saleId?: string }
  | { type: 'note'; customerId: string }
  | { type: 'convert' | 'pay' | 'reopen'; doc: Quotation }
  | null;

type CrmActionsApi = {
  openCustomer: () => void;
  openQuotation: (customerId?: string) => void;
  openEditDocument: (documentId: string) => void;
  openFollowUp: (customerId?: string, opts?: FollowUpOpts) => void;
  openSale: (customerId?: string) => void;
  openPayment: (customerId?: string, saleId?: string) => void;
  openNote: (customerId: string) => void;
  /** Opens a document over the current page. */
  viewDoc: (documentId: string) => void;
  confirm: (type: 'convert' | 'pay' | 'reopen', doc: Quotation) => void;
  notice: Notice | null;
  notify: (notice: Notice | null) => void;
};

const Ctx = createContext<CrmActionsApi | null>(null);

export function useCrmActions(): CrmActionsApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCrmActions requires CrmActionsProvider');
  return ctx;
}

export function CrmActionsProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const mobile = useIsMobile();
  const { state, customerById, convertQuotationToInvoice, markInvoicePaid, reopenInvoice } = useCrm();
  const [active, setActive] = useState<Active>(null);
  const [notice, notify] = useState<Notice | null>(null);
  const close = useCallback(() => setActive(null), []);

  useEffect(() => notify(null), [location.pathname]);
  const arrived = (location.state as { notice?: Notice } | null)?.notice;
  useEffect(() => { if (arrived) notify(arrived); }, [arrived]);

  const api = useMemo<CrmActionsApi>(() => ({
    openCustomer: () => setActive({ type: 'customer' }),
    openQuotation: (customer) => navigate(newDocPath(customer ? { customer } : {})),
    openEditDocument: (edit) => navigate(newDocPath({ edit })),
    openFollowUp: (customerId, opts) => setActive({ type: 'followUp', customerId, ...opts }),
    openSale: (customer) => navigate(newSalePath(customer)),
    openPayment: (customerId, saleId) => setActive({ type: 'payment', customerId, saleId }),
    openNote: (customerId) => setActive({ type: 'note', customerId }),
    viewDoc: (id) => {
      const params = new URLSearchParams(location.search);
      params.set('doc', id);
      navigate({ pathname: location.pathname, search: params.toString() }, { state: { inApp: true } });
    },
    confirm: (type, doc) => setActive({ type, doc }),
    notice, notify,
  }), [navigate, location.pathname, location.search, notice]);

  const done = (text: string) => { close(); notify({ text }); };

  let overlay: ReactNode = null;
  if (active?.type === 'customer') {
    overlay = (
      <CrmFormDialog long title="Add customer" onClose={close}>
        <AddCustomerForm onCreated={(c) => {
          close();
          navigate(customerPath(c.id), { state: { notice: { text: `${c.name} added to your customers.` } } });
        }} />
      </CrmFormDialog>
    );
  } else if (active?.type === 'followUp') {
    const name = active.customerId ? customerById(active.customerId)?.name : undefined;
    overlay = (
      <CrmFormDialog title={active.rescheduleId ? 'Move follow-up' : 'Add follow-up'} description={name} onClose={close}>
        <AddFollowUpForm presetCustomerId={active.customerId} quickTomorrow={active.quickTomorrow} rescheduleId={active.rescheduleId} onDone={done} />
      </CrmFormDialog>
    );
  } else if (active?.type === 'payment') {
    overlay = (
      <CrmFormDialog title="Record payment" onClose={close}>
        <AddPaymentForm presetCustomerId={active.customerId} presetSaleId={active.saleId} onDone={done} onLeave={close} />
      </CrmFormDialog>
    );
  } else if (active?.type === 'note') {
    overlay = (
      <CrmFormDialog title="Add note" onClose={close}>
        <AddNoteForm presetCustomerId={active.customerId} onDone={() => done('Note saved.')} />
      </CrmFormDialog>
    );
  } else if (active) {
    const { doc, type } = active;
    const who = customerById(doc.customerId)?.name ?? 'this customer';
    const sale = state.sales.find((s) => s.id === doc.dealId);
    const due = sale && sale.amount > 0 ? pendingAmount(sale) || doc.total : doc.total;
    const copy = {
      convert: {
        title: `Convert ${doc.number} to an invoice?`,
        body: `This creates an unpaid invoice of ${formatInr(doc.total)} for ${who} and marks the quotation as accepted.`,
        label: 'Convert to invoice',
        run: () => {
          const invoice = convertQuotationToInvoice(doc.id);
          if (!invoice) return;
          const text = `${doc.number} is now invoice ${invoice.number}.`;
          if (mobile) navigate(docPath(invoice), { state: { notice: { text, docId: invoice.id } } });
          else navigate(crmPath('invoices'), { state: { notice: { text, action: { label: 'View invoice', to: docPath(invoice) } } } });
        },
      },
      pay: {
        title: `Record payment for ${doc.number}?`,
        body: `This records ${formatInr(due)} received from ${who} and marks the invoice as paid.`,
        label: 'Mark as paid',
        run: () => { markInvoicePaid(doc.id); notify({ text: `${doc.number} is marked as paid.`, docId: doc.id }); },
      },
      reopen: {
        title: `Undo payment for ${doc.number}?`,
        body: 'This removes the payment recorded for this invoice and marks it as unpaid.',
        label: 'Undo payment',
        run: () => { reopenInvoice(doc.id); notify({ text: `${doc.number} is unpaid again.`, docId: doc.id }); },
      },
    }[type];
    overlay = (
      <ConfirmDialog open title={copy.title} confirmLabel={copy.label} danger={type === 'reopen'} onClose={close}
        onConfirm={() => { close(); copy.run(); }}>
        {copy.body}
      </ConfirmDialog>
    );
  }

  return <Ctx.Provider value={api}>{children}{overlay}</Ctx.Provider>;
}
