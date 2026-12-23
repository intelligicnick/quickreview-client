import { useMemo, useState } from 'react';
import { CrmFormField, CrmSubmitButton } from '../CrmSubpage';
import { formatInr, pendingAmount } from '../../../lib/crm/format';
import { useCrm } from '../../../lib/crm/context';

type Props = {
  presetCustomerId?: string;
  presetSaleId?: string;
  onDone: () => void;
};

export function AddPaymentForm({ presetCustomerId, presetSaleId, onDone }: Props) {
  const { state, recordPayment } = useCrm();

  const sales = useMemo(() => {
    if (presetSaleId) return state.sales.filter((s) => s.id === presetSaleId);
    if (presetCustomerId) return state.sales.filter((s) => s.customerId === presetCustomerId);
    return state.sales.filter((s) => pendingAmount(s) > 0);
  }, [state.sales, presetSaleId, presetCustomerId]);

  const [saleId, setSaleId] = useState(presetSaleId ?? sales[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const sale = state.sales.find((s) => s.id === saleId);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!saleId || !amount) return;
    recordPayment({ saleId, amount: Number(amount), note: note.trim() || undefined });
    onDone();
  }

  if (sales.length === 0) {
    return (
      <p className="text-sm text-muted">
        No sales with a balance for this customer. Add a sale first, then record a payment.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <CrmFormField label="Sale" required>
        <select className="field" value={saleId} onChange={(e) => setSaleId(e.target.value)} required>
          {sales.map((s) => {
            const c = state.customers.find((x) => x.id === s.customerId);
            return (
              <option key={s.id} value={s.id}>
                {c?.name} — {s.title} ({formatInr(pendingAmount(s))} pending)
              </option>
            );
          })}
        </select>
      </CrmFormField>
      {sale ? (
        <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-body">
          Total {formatInr(sale.amount)} · Received {formatInr(sale.received)} · Pending {formatInr(pendingAmount(sale))}
        </p>
      ) : null}
      <CrmFormField label="Amount received (₹)" required>
        <input
          className="field"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
      </CrmFormField>
      <CrmFormField label="Note">
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} />
      </CrmFormField>
      <CrmSubmitButton>Save payment</CrmSubmitButton>
    </form>
  );
}