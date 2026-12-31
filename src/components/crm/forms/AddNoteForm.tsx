import { useState } from 'react';
import { useCrm } from '../../../lib/crm/context';
import { CrmForm, useCrmSubmit } from '../CrmForm';
import { CustomerSelect, TextAreaField } from '../CrmUi';

export function AddNoteForm({ presetCustomerId, page, onDone }: { presetCustomerId?: string; page?: boolean; onDone: (customerId: string) => void }) {
  const { addNote } = useCrm();
  const form = useCrmSubmit();
  const [customerId, setCustomerId] = useState(presetCustomerId ?? '');
  const [text, setText] = useState('');

  function submit() {
    if (!customerId || !text.trim()) return;
    void form.submit(() => {
      addNote(customerId, text.trim());
      return () => onDone(customerId);
    });
  }

  return (
    <CrmForm form={form} dirty={Boolean(text.trim())} submitLabel="Save note" onSubmit={submit} page={page}>
      {!presetCustomerId && <CustomerSelect value={customerId} onChange={(e) => setCustomerId(e.target.value)} />}
      <TextAreaField label="Note" required data-autofocus placeholder="What did you talk about?" value={text} onChange={(e) => setText(e.target.value)} />
    </CrmForm>
  );
}
