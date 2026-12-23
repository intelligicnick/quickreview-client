import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CrmDrawer } from './CrmDrawer';
import { AddCustomerForm } from './forms/AddCustomerForm';
import { AddFollowUpForm } from './forms/AddFollowUpForm';
import { AddPaymentForm } from './forms/AddPaymentForm';
import { AddQuotationForm } from './forms/AddQuotationForm';
import { AddSaleForm } from './forms/AddSaleForm';
import { crmPath } from '../../lib/crm/paths';
import { useCrm } from '../../lib/crm/context';

type DrawerState =
  | { type: 'customer' }
  | { type: 'quotation'; customerId?: string; editDocId?: string }
  | { type: 'followUp'; customerId?: string; quickTomorrow?: boolean; rescheduleId?: string }
  | { type: 'sale'; customerId?: string }
  | { type: 'payment'; customerId?: string; saleId?: string }
  | null;

type CrmCreateDrawerApi = {
  openCustomer: () => void;
  openQuotation: (customerId?: string) => void;
  openEditDocument: (documentId: string) => void;
  openFollowUp: (customerId?: string, opts?: { quickTomorrow?: boolean; rescheduleId?: string }) => void;
  openSale: (customerId?: string) => void;
  openPayment: (customerId?: string, saleId?: string) => void;
  close: () => void;
};

const CrmCreateDrawerContext = createContext<CrmCreateDrawerApi | null>(null);

export function useCrmCreateDrawer(): CrmCreateDrawerApi {
  const ctx = useContext(CrmCreateDrawerContext);
  if (!ctx) throw new Error('useCrmCreateDrawer must be used within CrmCreateDrawerProvider');
  return ctx;
}

function drawerMeta(
  drawer: DrawerState,
  editingDoc?: { documentType: 'quotation' | 'invoice'; number: string },
): { title: string; description?: string; wide?: boolean } {
  if (!drawer) return { title: '' };
  switch (drawer.type) {
    case 'customer':
      return { title: 'Add customer', description: 'Name and mobile are required.' };
    case 'quotation':
      if (editingDoc) {
        const kind = editingDoc.documentType === 'invoice' ? 'invoice' : 'quotation';
        return {
          title: `Edit ${kind}`,
          description: editingDoc.number,
          wide: true,
        };
      }
      return {
        title: 'Create quotation',
        description: 'Add one or more products from your catalog.',
        wide: true,
      };
    case 'followUp':
      return {
        title: drawer.rescheduleId ? 'Reschedule follow-up' : 'Add follow-up',
        description: drawer.quickTomorrow ? 'Tomorrow at 11:00 — adjust if needed.' : 'Set when to call or meet next.',
      };
    case 'sale':
      return {
        title: 'Add sale',
        description: 'Add products on the right — preview updates on the left.',
        wide: true,
      };
    case 'payment':
      return { title: 'Record payment', description: 'Apply an amount received against a sale.' };
    default:
      return { title: '' };
  }
}

function drawerFormKey(drawer: DrawerState): string {
  if (!drawer) return 'closed';
  if (drawer.type === 'quotation') return `q-${drawer.customerId ?? ''}-${drawer.editDocId ?? ''}`;
  if (drawer.type === 'followUp') {
    return `fu-${drawer.customerId ?? ''}-${drawer.quickTomorrow ? 'q' : 'f'}-${drawer.rescheduleId ?? ''}`;
  }
  if (drawer.type === 'sale') return `sale-${drawer.customerId ?? ''}`;
  if (drawer.type === 'payment') return `pay-${drawer.customerId ?? ''}-${drawer.saleId ?? ''}`;
  return drawer.type;
}

export function CrmCreateDrawerProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { state } = useCrm();
  const [drawer, setDrawer] = useState<DrawerState>(null);

  const close = useCallback(() => setDrawer(null), []);

  const openCustomer = useCallback(() => setDrawer({ type: 'customer' }), []);
  const openQuotation = useCallback((customerId?: string) => {
    setDrawer({ type: 'quotation', customerId });
  }, []);
  const openEditDocument = useCallback((documentId: string) => {
    setDrawer({ type: 'quotation', editDocId: documentId });
  }, []);
  const openFollowUp = useCallback(
    (customerId?: string, opts?: { quickTomorrow?: boolean; rescheduleId?: string }) => {
      setDrawer({ type: 'followUp', customerId, quickTomorrow: opts?.quickTomorrow, rescheduleId: opts?.rescheduleId });
    },
    [],
  );
  const openSale = useCallback((customerId?: string) => {
    setDrawer({ type: 'sale', customerId });
  }, []);
  const openPayment = useCallback((customerId?: string, saleId?: string) => {
    setDrawer({ type: 'payment', customerId, saleId });
  }, []);

  const api = useMemo(
    () => ({ openCustomer, openQuotation, openEditDocument, openFollowUp, openSale, openPayment, close }),
    [openCustomer, openQuotation, openEditDocument, openFollowUp, openSale, openPayment, close],
  );

  const editingDoc =
    drawer?.type === 'quotation' && drawer.editDocId
      ? state.quotations.find((q) => q.id === drawer.editDocId)
      : undefined;
  const { title, description, wide } = drawerMeta(drawer, editingDoc);
  const formKey = drawerFormKey(drawer);

  return (
    <CrmCreateDrawerContext.Provider value={api}>
      {children}
      <CrmDrawer open={drawer !== null} title={title} description={description} onClose={close} wide={wide}>
        {drawer?.type === 'customer' ? (
          <AddCustomerForm
            key={formKey}
            onCreated={(customer) => {
              close();
              navigate(crmPath(`customers/${customer.id}`));
            }}
          />
        ) : null}
        {drawer?.type === 'quotation' ? (
          <AddQuotationForm
            key={formKey}
            presetCustomerId={drawer.customerId}
            editDocumentId={drawer.editDocId}
            onDone={close}
          />
        ) : null}
        {drawer?.type === 'followUp' ? (
          <AddFollowUpForm
            key={formKey}
            presetCustomerId={drawer.customerId}
            quickTomorrow={drawer.quickTomorrow}
            rescheduleId={drawer.rescheduleId}
            onDone={close}
          />
        ) : null}
        {drawer?.type === 'sale' ? (
          <AddSaleForm key={formKey} presetCustomerId={drawer.customerId} onDone={close} />
        ) : null}
        {drawer?.type === 'payment' ? (
          <AddPaymentForm
            key={formKey}
            presetCustomerId={drawer.customerId}
            presetSaleId={drawer.saleId}
            onDone={close}
          />
        ) : null}
      </CrmDrawer>
    </CrmCreateDrawerContext.Provider>
  );
}