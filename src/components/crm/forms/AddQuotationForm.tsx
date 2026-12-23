import { useMemo, useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { ContactActions } from '../ContactActions';
import { QuotationPreview } from '../QuotationPreview';
import { AddCustomerForm } from './AddCustomerForm';
import { CrmFormField, CrmSubmitButton } from '../CrmSubpage';
import { Download } from 'lucide-react';
import { Button } from '../../ui/Button';
import { formatInr } from '../../../lib/crm/format';
import { downloadQuotationPdf } from '../../../lib/crm/invoice-pdf';
import { useCrm } from '../../../lib/crm/context';
import type { Quotation, QuotationLine } from '../../../lib/crm/types';

const ADD_CUSTOMER_VALUE = '__add_customer__';

type Props = {
  presetCustomerId?: string;
  editDocumentId?: string;
  onDone: () => void;
};

function lineSummary(lines: QuotationLine[]): string {
  const names = lines.map((l) => l.name).slice(0, 3);
  if (lines.length > 3) return `${names.join(', ')} +${lines.length - 3} more`;
  return names.join(', ') || 'our services';
}

export function AddQuotationForm({ presetCustomerId = '', editDocumentId, onDone }: Props) {
  const { state, createQuotation, updateDocument, customerById } = useCrm();
  const editDoc = editDocumentId ? state.quotations.find((q) => q.id === editDocumentId) : undefined;
  const isEdit = Boolean(editDoc);
  const isInvoice = editDoc?.documentType === 'invoice';

  const [customerId, setCustomerId] = useState(presetCustomerId || editDoc?.customerId || '');
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [lines, setLines] = useState<QuotationLine[]>(() =>
    editDoc?.lines ? structuredClone(editDoc.lines) : [],
  );
  const [pickCatalogId, setPickCatalogId] = useState('');
  const [pickQuantity, setPickQuantity] = useState('1');
  const [discount, setDiscount] = useState(() => String(editDoc?.discount ?? 0));
  const [createdDoc, setCreatedDoc] = useState<Quotation | null>(null);

  const customer = customerId ? customerById(customerId) : undefined;
  const discountNum = Number(discount) || 0;

  const pickItem = state.catalog.find((c) => c.id === pickCatalogId);

  function onCustomerChange(value: string) {
    if (value === ADD_CUSTOMER_VALUE) {
      setAddingCustomer(true);
      return;
    }
    setCustomerId(value);
    setAddingCustomer(false);
  }

  function addLine() {
    if (!pickItem) return;
    const qty = Number(pickQuantity) || 1;
    setLines((prev) => [
      ...prev,
      {
        catalogItemId: pickItem.id,
        name: pickItem.name,
        quantity: qty,
        unitPrice: pickItem.price,
        taxPercent: pickItem.taxPercent,
      },
    ]);
    setPickCatalogId('');
    setPickQuantity('1');
  }

  function updateLineQty(index: number, quantity: string) {
    const qty = Number(quantity) || 0;
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, quantity: qty } : line)));
  }

  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId || lines.length === 0) return;
    const payload = { customerId, lines, discount: discountNum };
    if (isEdit && editDocumentId) {
      const doc = updateDocument(editDocumentId, payload);
      if (doc) setCreatedDoc(doc);
    } else {
      setCreatedDoc(createQuotation(payload));
    }
  }

  const heading = useMemo(() => {
    if (createdDoc?.documentType === 'invoice') return 'Invoice';
    if (isInvoice) return 'Edit invoice';
    if (isEdit) return 'Edit quotation';
    return 'Quotation';
  }, [createdDoc, isEdit, isInvoice]);

  if (createdDoc && customer) {
    const msg = `Hi ${customer.name}, here is your ${createdDoc.documentType === 'invoice' ? 'invoice' : 'quotation'} for ${lineSummary(createdDoc.lines)} — total ${formatInr(createdDoc.total)}.`;
    return (
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <QuotationPreview
          state={state}
          customer={customer}
          lines={createdDoc.lines}
          discount={createdDoc.discount}
          document={createdDoc}
          heading={heading}
        />
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {createdDoc.number} · {formatInr(createdDoc.total)} · {isEdit ? 'Saved' : 'Linked to customer & deal'}
          </p>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => downloadQuotationPdf(createdDoc, customer, state.profile)}
          >
            <Download className="h-4 w-4" aria-hidden />
            Download PDF
          </Button>
          <ContactActions mobile={customer.mobile} whatsAppMessage={msg} />
          <Button type="button" className="w-full" onClick={onDone}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  const preview = (
    <div className="min-w-0 lg:sticky lg:top-0">
      <QuotationPreview state={state} customer={customer} lines={lines} discount={discountNum} heading={heading} />
    </div>
  );

  const canSubmit = Boolean(customerId && lines.length > 0);

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      {preview}

      <div className="min-w-0 space-y-4">
        {addingCustomer ? (
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <p className="mb-3 text-sm font-semibold text-ink">New customer</p>
            <AddCustomerForm
              onCreated={(c) => {
                setCustomerId(c.id);
                setAddingCustomer(false);
              }}
              onCancel={() => setAddingCustomer(false)}
            />
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <CrmFormField label="Customer" required>
              <select
                className="field"
                value={customerId}
                onChange={(e) => onCustomerChange(e.target.value)}
                required
                disabled={Boolean(presetCustomerId) && !isEdit}
              >
                <option value="">Select customer</option>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                {!presetCustomerId ? <option value={ADD_CUSTOMER_VALUE}>+ Add new customer…</option> : null}
              </select>
            </CrmFormField>

            <div className="space-y-2">
              <CrmSectionLabel>Line items</CrmSectionLabel>
              {lines.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line py-4 text-center text-sm text-muted">
                  Add at least one product or service.
                </p>
              ) : (
                <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
                  {lines.map((line, index) => (
                    <li key={`${line.catalogItemId ?? line.name}-${index}`} className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-sm">
                      <p className="min-w-0 flex-1 font-medium text-ink">{line.name}</p>
                      <input
                        className="field !w-16 !min-h-9 py-1 text-center text-sm"
                        inputMode="decimal"
                        value={line.quantity}
                        onChange={(e) => updateLineQty(index, e.target.value)}
                        aria-label={`Quantity for ${line.name}`}
                      />
                      <p className="w-20 shrink-0 text-right text-xs tabular-nums text-muted">{formatInr(line.unitPrice)}</p>
                      <button
                        type="button"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                        aria-label={`Remove ${line.name}`}
                        onClick={() => removeLine(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-line bg-surface-2 p-3 space-y-3">
              <p className="text-sm font-semibold text-ink">Add product / service</p>
              <select className="field" value={pickCatalogId} onChange={(e) => setPickCatalogId(e.target.value)}>
                <option value="">Select from catalog</option>
                {state.catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.commerceCategory ? `[${c.commerceCategory}] ` : ''}
                    {c.name} — {formatInr(c.price)}
                  </option>
                ))}
              </select>
              {state.catalog.length === 0 ? (
                <p className="text-xs text-muted">Sync Quick Commerce in CRM, or add items in Quick Commerce.</p>
              ) : null}
              <div className="flex flex-wrap items-end gap-2">
                <CrmFormField label="Qty" className="!mb-0 min-w-[4.5rem] flex-1">
                  <input
                    className="field"
                    inputMode="decimal"
                    value={pickQuantity}
                    onChange={(e) => setPickQuantity(e.target.value)}
                  />
                </CrmFormField>
                <Button type="button" variant="secondary" className="shrink-0" disabled={!pickItem} onClick={addLine}>
                  Add line
                </Button>
              </div>
            </div>

            <CrmFormField label="Discount (₹)">
              <input
                className="field"
                inputMode="decimal"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </CrmFormField>
            <CrmSubmitButton disabled={!canSubmit}>
              {isEdit ? 'Save changes' : 'Generate quote'}
            </CrmSubmitButton>
          </form>
        )}
      </div>
    </div>
  );
}

function CrmSectionLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{children}</p>;
}