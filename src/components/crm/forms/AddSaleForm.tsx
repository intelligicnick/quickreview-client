import { useMemo, useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { QuotationPreview } from '../QuotationPreview';
import { CrmFormField, CrmSubmitButton } from '../CrmSubpage';
import { Button } from '../../ui/Button';
import { formatInr } from '../../../lib/crm/format';
import { quotationTotal } from '../../../lib/crm/store';
import { DEAL_STAGE_LABELS } from '../../../lib/crm/terminology';
import { useCrm } from '../../../lib/crm/context';
import type { DealStage, QuotationLine } from '../../../lib/crm/types';

type Props = {
  presetCustomerId?: string;
  onDone: () => void;
};

function saleTitleFromLines(lines: QuotationLine[]): string {
  if (lines.length === 0) return '';
  if (lines.length === 1) return lines[0].name;
  if (lines.length === 2) return `${lines[0].name}, ${lines[1].name}`;
  return `${lines[0].name} +${lines.length - 1} more`;
}

export function AddSaleForm({ presetCustomerId, onDone }: Props) {
  const { state, createSale, customerById } = useCrm();
  const [customerId, setCustomerId] = useState(presetCustomerId ?? '');
  const [lines, setLines] = useState<QuotationLine[]>([]);
  const [pickCatalogId, setPickCatalogId] = useState('');
  const [pickQuantity, setPickQuantity] = useState('1');
  const [customName, setCustomName] = useState('');
  const [customUnitPrice, setCustomUnitPrice] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [addCustom, setAddCustom] = useState(false);
  const [stage, setStage] = useState<DealStage>('interested');
  const lockCustomer = Boolean(presetCustomerId);

  const customer = customerId ? customerById(customerId) : undefined;
  const pickItem = state.catalog.find((c) => c.id === pickCatalogId);
  const totalAmount = useMemo(() => quotationTotal(lines, 0), [lines]);

  function addCatalogLine() {
    if (!pickItem) return;
    setLines((prev) => [
      ...prev,
      {
        catalogItemId: pickItem.id,
        name: pickItem.name,
        quantity: Number(pickQuantity) || 1,
        unitPrice: pickItem.price,
        taxPercent: pickItem.taxPercent,
      },
    ]);
    setPickCatalogId('');
    setPickQuantity('1');
  }

  function addCustomLine() {
    if (!customName.trim()) return;
    setLines((prev) => [
      ...prev,
      {
        name: customName.trim(),
        quantity: Number(customQty) || 1,
        unitPrice: Number(customUnitPrice) || 0,
        taxPercent: 0,
      },
    ]);
    setCustomName('');
    setCustomUnitPrice('');
    setCustomQty('1');
    setAddCustom(false);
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
    createSale({
      customerId,
      title: saleTitleFromLines(lines),
      amount: totalAmount,
      stage,
    });
    onDone();
  }

  const preview = (
    <div className="min-w-0 lg:sticky lg:top-0">
      <QuotationPreview
        state={state}
        customer={customer}
        lines={lines}
        discount={0}
        mode="sale"
        heading="Sale preview"
      />
    </div>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      {preview}

      <form onSubmit={submit} className="min-w-0 space-y-4">
        <CrmFormField label="Customer" required>
          <select
            className="field"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            required
            disabled={lockCustomer}
          >
            <option value="">Select</option>
            {state.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </CrmFormField>

        <div className="space-y-2">
          <SectionLabel>Line items</SectionLabel>
          {lines.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line py-4 text-center text-sm text-muted">
              Add at least one product or service.
            </p>
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
              {lines.map((line, index) => (
                <li
                  key={`${line.catalogItemId ?? line.name}-${index}`}
                  className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-sm"
                >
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
          {!addCustom ? (
            <>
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
                <p className="text-xs text-muted">Sync Quick Commerce, or add a custom item below.</p>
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
                <Button type="button" variant="secondary" className="shrink-0" disabled={!pickItem} onClick={addCatalogLine}>
                  Add line
                </Button>
              </div>
              <button
                type="button"
                className="text-xs font-semibold text-brand"
                onClick={() => setAddCustom(true)}
              >
                + Custom item (not in catalog)
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">Custom item</p>
                <button type="button" className="text-xs font-semibold text-muted" onClick={() => setAddCustom(false)}>
                  Back to catalog
                </button>
              </div>
              <CrmFormField label="Name" required>
                <input className="field" value={customName} onChange={(e) => setCustomName(e.target.value)} required />
              </CrmFormField>
              <div className="grid grid-cols-2 gap-2">
                <CrmFormField label="Rate (₹)" required>
                  <input
                    className="field"
                    inputMode="decimal"
                    value={customUnitPrice}
                    onChange={(e) => setCustomUnitPrice(e.target.value)}
                    required
                  />
                </CrmFormField>
                <CrmFormField label="Qty" required>
                  <input
                    className="field"
                    inputMode="decimal"
                    value={customQty}
                    onChange={(e) => setCustomQty(e.target.value)}
                    required
                  />
                </CrmFormField>
              </div>
              <Button type="button" variant="secondary" className="w-full" disabled={!customName.trim()} onClick={addCustomLine}>
                Add custom line
              </Button>
            </>
          )}
        </div>

        <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm">
          <span className="text-muted">Deal total </span>
          <span className="font-display font-bold tabular-nums text-ink">{formatInr(totalAmount)}</span>
        </p>

        <CrmFormField label="Stage">
          <select className="field" value={stage} onChange={(e) => setStage(e.target.value as DealStage)}>
            {(['new', 'interested', 'quotation', 'negotiation', 'won'] as DealStage[]).map((st) => (
              <option key={st} value={st}>
                {DEAL_STAGE_LABELS[st]}
              </option>
            ))}
          </select>
        </CrmFormField>
        <CrmSubmitButton disabled={!customerId || lines.length === 0}>Save sale</CrmSubmitButton>
      </form>
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{children}</p>;
}