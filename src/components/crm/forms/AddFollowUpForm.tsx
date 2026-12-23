import { useMemo, useState } from 'react';
import { CrmFormField, CrmSubmitButton } from '../CrmSubpage';
import { useCrm } from '../../../lib/crm/context';

function tomorrowDateInput() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

type Props = {
  presetCustomerId?: string;
  quickTomorrow?: boolean;
  rescheduleId?: string;
  onDone: () => void;
};

export function AddFollowUpForm({ presetCustomerId, quickTomorrow, rescheduleId, onDone }: Props) {
  const { state, addFollowUp, rescheduleFollowUp } = useCrm();
  const customers = useMemo(() => state.customers, [state.customers]);

  const [customerId, setCustomerId] = useState(presetCustomerId ?? '');
  const [date, setDate] = useState(() => tomorrowDateInput());
  const [time, setTime] = useState('11:00');
  const [reason, setReason] = useState(() => (quickTomorrow ? 'Follow-up' : 'Quotation'));

  const lockCustomer = Boolean(presetCustomerId);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) return;
    const dueAt = new Date(`${date}T${time}:00`).toISOString();
    if (rescheduleId) {
      rescheduleFollowUp(rescheduleId, dueAt);
    } else {
      addFollowUp({ customerId, dueAt, reason });
    }
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <CrmFormField label="Follow up with" required>
        <select
          className="field"
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
          required
          disabled={lockCustomer}
        >
          <option value="">Select customer</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </CrmFormField>
      <div className="grid grid-cols-2 gap-3">
        <CrmFormField label="Date" required>
          <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} required />
        </CrmFormField>
        <CrmFormField label="Time" required>
          <input type="time" className="field" value={time} onChange={(e) => setTime(e.target.value)} required />
        </CrmFormField>
      </div>
      <CrmFormField label="Reason">
        <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} />
      </CrmFormField>
      <CrmSubmitButton>{rescheduleId ? 'Save' : 'Save follow-up'}</CrmSubmitButton>
    </form>
  );
}