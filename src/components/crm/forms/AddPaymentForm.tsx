import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCrm } from '../../../lib/crm/context';
import { formatInr, pendingAmount } from '../../../lib/crm/format';
import { newSalePath } from '../../../lib/crm/paths';
import { Field } from '../../ui';
import { CrmForm, useCrmSubmit } from '../CrmForm';
import { captionClass, MoneyInput, SelectField } from '../CrmUi';

type Props = { presetCustomerId?: string; presetSaleId?: string; onDone: (message: string) => void; onLeave: () => void };

export function AddPaymentForm({ presetCustomerId, presetSaleId, onDone, onLeave }: Props) {
  const { state, recordPayment, customerById } = useCrm();
  const form = useCrmSubmit();
  // Snapshot the choices so a fully paid sale stays listed while saving.
  const [ids] = useState(() => state.sales
    .filter((s) => (presetSaleId ? s.id === presetSaleId : presetCustomerId ? s.customerId === presetCustomerId : pendingAmount(s) > 0))
    .map((s) => s.id));
  const sales = state.sales.filter((s) => ids.includes(s.id));
  const [saleId, setSaleId] = useState(presetSaleId ?? ids[0] ?? '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const sale = sales.find((s) => s.id === saleId);

  function submit() {
    const value = Number(amount);
    if (!saleId || !(value > 0)) return;
    void form.submit(() => {
      recordPayment({ saleId, amount: value, note: note.trim() || undefined });
      return () => onDone(`Payment of ${formatInr(value)} recorded.`);
    });
  }

  if (sales.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 pt-1">
        <p>There are no sales with money due. Add a sale first, then record a payment.</p>
        <Link to={newSalePath(presetCustomerId)} onClick={onLeave} className="ui-btn">Add sale</Link>
      </div>
    );
  }

  return (
    <CrmForm form={form} dirty={Boolean(amount || note)} submitLabel="Save payment" onSubmit={submit}>
      <div className="flex flex-col gap-1.5">
        <SelectField label="Sale" required value={saleId} onChange={(e) => setSaleId(e.target.value)}>
          {sales.map((s) => (
            <option key={s.id} value={s.id}>{customerById(s.customerId)?.name}, {s.title} ({formatInr(pendingAmount(s))} due)</option>
          ))}
        </SelectField>
        {sale && <p className={captionClass}>Total {formatInr(sale.amount)} · Received {formatInr(sale.received)} · Due {formatInr(pendingAmount(sale))}</p>}
      </div>
      <MoneyInput label="Amount received" required min={1} data-autofocus value={amount} onChange={(e) => setAmount(e.target.value)} />
      <Field label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
    </CrmForm>
  );
}
