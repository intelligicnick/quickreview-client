import { useState } from 'react';
import { Send } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCrm } from '../../../lib/crm/context';
import { formatInr, formatShortDate } from '../../../lib/crm/format';
import { crmPath, customerPath, docPath } from '../../../lib/crm/paths';
import { previewQuotationNumber } from '../../../lib/crm/store';
import type { Quotation, QuotationLine } from '../../../lib/crm/types';
import { docMessage, tomorrowAt11 } from '../../../lib/crm/view';
import { whatsAppHref } from '../../../lib/crm/whatsapp';
import { Button, Switch, useIsMobile } from '../../ui';
import { useCrmSubmit } from '../CrmForm';
import { captionClass, MoneyInput } from '../CrmUi';
import { Totals } from '../QuotationPreview';
import { BuilderPage } from './BuilderPage';
import { CustomerPicker, LineItemsEditor, validateLines } from './LineItemsEditor';

export function AddQuotationForm({ presetCustomerId, editDoc }: { presetCustomerId?: string; editDoc?: Quotation }) {
  const { state, createQuotation, updateDocument, addFollowUp, customerById } = useCrm();
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const form = useCrmSubmit();
  const preset = presetCustomerId ? customerById(presetCustomerId) : undefined;
  const [initial] = useState(() => ({
    customerId: editDoc?.customerId ?? preset?.id ?? '',
    lines: structuredClone(editDoc?.lines ?? []) as QuotationLine[],
    discount: editDoc?.discount ? String(editDoc.discount) : '',
  }));
  const [number] = useState(() => editDoc?.number ?? previewQuotationNumber(state));
  const [v, setV] = useState(initial);
  const [remind, setRemind] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const discount = Math.max(0, Number(v.discount) || 0);
  const kind = editDoc?.documentType ?? 'quotation';
  const change = (patch: Partial<typeof v>) => { setV({ ...v, ...patch }); setError(null); };

  function save(send: boolean) {
    const problem = validateLines(v.customerId, v.lines);
    setError(problem);
    if (problem) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    setSending(send);
    void form.submit(() => {
      const payload = { customerId: v.customerId, lines: v.lines, discount };
      const doc = editDoc ? updateDocument(editDoc.id, payload) : createQuotation(payload);
      if (!doc) return () => setError('This document can no longer be edited.');
      const customer = customerById(doc.customerId);
      if (remind && !editDoc) {
        addFollowUp({ customerId: doc.customerId, dueAt: tomorrowAt11().toISOString(), reason: `Follow up on quotation ${doc.number} · ${formatInr(doc.total)}` });
      }
      // Opened during the click so the browser doesn't block the new tab.
      if (send && customer) window.open(whatsAppHref(customer.mobile, docMessage(doc, customer)), '_blank', 'noopener');
      const text = editDoc ? `Changes to ${doc.number} saved.` : `Quotation ${doc.number} saved.`;
      return () => navigate(docPath(doc), { replace: true, state: { notice: { text, docId: doc.id } } });
    });
  }

  const reminder = !editDoc && (
    <div className="crm-remind relative md:rounded-xl md:border md:border-line md:bg-white md:p-5">
      <Switch id="crm-remind" label="Remind me to follow up" checked={remind} onChange={setRemind} disabled={form.busy || form.failed} />
      <p className={`pointer-events-none absolute bottom-0 left-0 md:bottom-5 md:left-5 ${captionClass}`}>Tomorrow, 11 am</p>
    </div>
  );

  return (
    <BuilderPage
      title={editDoc ? `Edit ${kind}` : 'New quotation'}
      description={`${number}, ${formatShortDate(editDoc?.createdAt ?? new Date().toISOString())}`}
      mobileSubtitle={number}
      backTo={editDoc ? docPath(editDoc) : preset ? customerPath(preset.id) : crmPath('quotations')}
      backLabel={editDoc ? editDoc.number : preset ? preset.name : 'Quotations'}
      form={form} error={error} dirty={JSON.stringify(v) !== JSON.stringify(initial)}
      actions={editDoc
        ? <Button loading={form.busy} onClick={() => save(false)}>{form.busy ? 'Saving…' : 'Save changes'}</Button>
        : <>
            <Button variant="secondary" disabled={form.busy && sending} loading={form.busy && !sending} onClick={() => save(false)}>
              {form.busy && !sending ? 'Saving…' : 'Save'}
            </Button>
            <Button className="max-md:grow-[1.6]! max-md:px-2!" disabled={form.busy && !sending} loading={form.busy && sending} onClick={() => save(true)}>
              {!(form.busy && sending) && <Send aria-hidden />}
              {form.busy && sending ? 'Saving…' : mobile ? 'Send on WhatsApp' : 'Save and send'}
            </Button>
          </>}
      sections={[
        <>
          {!mobile && <h2 className="text-base/[23px] font-semibold">Customer</h2>}
          <CustomerPicker value={v.customerId} onChange={(customerId) => change({ customerId })} allowNew />
        </>,
        <LineItemsEditor lines={v.lines} onChange={(lines) => change({ lines })} />,
      ]}
      summary={<Totals roomy lines={v.lines} discount={discount} extra={
        <div className="flex items-center gap-3 text-sm">
          <dt className="flex-1 text-muted">Discount</dt>
          <dd className="w-32">
            <MoneyInput label="Discount in rupees" hideLabel placeholder="0" disabled={form.busy || form.failed}
              value={v.discount} onChange={(e) => change({ discount: e.target.value })} />
          </dd>
        </div>
      } />}
      aside={reminder}
    />
  );
}
