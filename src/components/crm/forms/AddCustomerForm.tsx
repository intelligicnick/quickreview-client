import { useState } from 'react';
import { useCrm } from '../../../lib/crm/context';
import type { Customer } from '../../../lib/crm/types';
import { Field } from '../../ui';
import { CrmForm, useCrmSubmit } from '../CrmForm';
import { TextAreaField } from '../CrmUi';

const blank = { name: '', mobile: '', company: '', email: '', customerType: '', notes: '' };

export function AddCustomerForm({ onCreated }: { onCreated: (customer: Customer) => void }) {
  const { addCustomer } = useCrm();
  const form = useCrmSubmit();
  const [v, setV] = useState(blank);
  const [errors, setErrors] = useState<{ name?: string; mobile?: string }>({});
  const bind = (key: keyof typeof blank) => ({ value: v[key], onChange: (e: { target: { value: string } }) => setV({ ...v, [key]: e.target.value }) });

  function submit() {
    const name = v.name.trim();
    const mobile = v.mobile.trim();
    const next = {
      name: name ? undefined : 'Enter the customer’s name.',
      mobile: mobile.replace(/\D/g, '').length >= 7 ? undefined : 'Enter a valid mobile number.',
    };
    setErrors(next);
    if (next.name || next.mobile) return;
    void form.submit(() => {
      const customer = addCustomer({
        name, mobile,
        company: v.company.trim() || undefined,
        email: v.email.trim() || undefined,
        customerType: v.customerType.trim() || undefined,
        notes: v.notes.trim() || undefined,
      });
      return () => onCreated(customer);
    });
  }

  return (
    <CrmForm form={form} dirty={Object.values(v).some(Boolean)} submitLabel="Save customer" onSubmit={submit}>
      <Field label="Name" required data-autofocus autoComplete="off" error={errors.name} {...bind('name')} />
      <Field label="Mobile" required type="tel" inputMode="tel" autoComplete="off" error={errors.mobile} {...bind('mobile')} />
      <Field label="Company (optional)" autoComplete="off" {...bind('company')} />
      <Field label="Email (optional)" type="email" autoComplete="off" {...bind('email')} />
      <Field label="Customer type (optional)" placeholder="For example, retail or wholesale" {...bind('customerType')} />
      <TextAreaField label="Notes (optional)" {...bind('notes')} />
    </CrmForm>
  );
}
