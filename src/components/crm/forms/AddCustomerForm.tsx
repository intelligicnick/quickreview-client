import { useState } from 'react';
import { CrmFormField, CrmSubmitButton } from '../CrmSubpage';
import { Button } from '../../ui/Button';
import { useCrm } from '../../../lib/crm/context';
import type { Customer } from '../../../lib/crm/types';

type Props = {
  onCreated: (customer: Customer) => void;
  onCancel?: () => void;
};

export function AddCustomerForm({ onCreated, onCancel }: Props) {
  const { addCustomer } = useCrm();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [customerType, setCustomerType] = useState('');
  const [notes, setNotes] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !mobile.trim()) return;
    const customer = addCustomer({
      name: name.trim(),
      mobile: mobile.trim(),
      company: company.trim() || undefined,
      email: email.trim() || undefined,
      customerType: customerType.trim() || undefined,
      notes: notes.trim() || undefined,
    });
    onCreated(customer);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <CrmFormField label="Name" required>
        <input className="field" required autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      </CrmFormField>
      <CrmFormField label="Mobile" required>
        <input
          className="field"
          required
          inputMode="tel"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
        />
      </CrmFormField>
      <CrmFormField label="Company">
        <input className="field" value={company} onChange={(e) => setCompany(e.target.value)} />
      </CrmFormField>
      <CrmFormField label="Email">
        <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </CrmFormField>
      <CrmFormField label="Customer type" hint="e.g. Retail or Wholesale">
        <input className="field" value={customerType} onChange={(e) => setCustomerType(e.target.value)} />
      </CrmFormField>
      <CrmFormField label="Notes">
        <textarea className="field min-h-24" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </CrmFormField>
      <div className={onCancel ? 'flex flex-col gap-2 sm:flex-row' : undefined}>
        {onCancel ? (
          <Button type="button" variant="secondary" className="w-full sm:flex-1" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <CrmSubmitButton className={onCancel ? 'w-full sm:flex-1' : undefined}>Save customer</CrmSubmitButton>
      </div>
    </form>
  );
}