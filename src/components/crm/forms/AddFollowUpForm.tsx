import { useState } from 'react';
import { useCrm } from '../../../lib/crm/context';
import { formatFollowUpTime } from '../../../lib/crm/format';
import { tomorrowAt11 } from '../../../lib/crm/view';
import { Field } from '../../ui';
import { CrmForm, useCrmSubmit } from '../CrmForm';
import { CustomerSelect } from '../CrmUi';

const pad = (n: number) => String(n).padStart(2, '0');
const dateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

type Props = { presetCustomerId?: string; quickTomorrow?: boolean; rescheduleId?: string; onDone: (message: string) => void };

export function AddFollowUpForm({ presetCustomerId, quickTomorrow, rescheduleId, onDone }: Props) {
  const { state, addFollowUp, rescheduleFollowUp } = useCrm();
  const form = useCrmSubmit();
  const moving = state.followUps.find((f) => f.id === rescheduleId);
  const lockedId = presetCustomerId || moving?.customerId;
  const [initial] = useState(() => ({
    customerId: lockedId ?? '',
    date: dateInput(tomorrowAt11()),
    time: '11:00',
    reason: moving?.reason ?? (quickTomorrow ? 'Follow-up' : 'Quotation'),
  }));
  const [v, setV] = useState(initial);
  const bind = (key: keyof typeof initial) => ({ value: v[key], onChange: (e: { target: { value: string } }) => setV({ ...v, [key]: e.target.value }) });

  function submit() {
    if (!v.customerId) return;
    const dueAt = new Date(`${v.date}T${v.time}:00`).toISOString();
    void form.submit(() => {
      if (rescheduleId) rescheduleFollowUp(rescheduleId, dueAt);
      else addFollowUp({ customerId: v.customerId, dueAt, reason: v.reason.trim() || 'Follow-up' });
      return () => onDone(`Follow-up ${rescheduleId ? 'moved to' : 'saved for'} ${formatFollowUpTime(dueAt)}.`);
    });
  }

  return (
    <CrmForm form={form} dirty={JSON.stringify(v) !== JSON.stringify(initial)} submitLabel={rescheduleId ? 'Move follow-up' : 'Save follow-up'} onSubmit={submit}>
      {!moving && <CustomerSelect label="Follow up with" disabled={Boolean(lockedId)} {...bind('customerId')} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" type="date" required {...bind('date')} />
        <Field label="Time" type="time" required {...bind('time')} />
      </div>
      {!rescheduleId && <Field label="Reason" {...bind('reason')} />}
    </CrmForm>
  );
}
