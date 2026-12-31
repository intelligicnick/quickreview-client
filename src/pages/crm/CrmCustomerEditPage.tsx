import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CrmForm, CrmFormPage, useCrmSubmit } from '../../components/crm/CrmForm';
import { CustomerNotFound } from '../../components/crm/CrmSubpage';
import { SelectField } from '../../components/crm/CrmUi';
import { Field } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { customerPath } from '../../lib/crm/paths';
import { DEAL_STAGE_LABELS, DEAL_STAGES } from '../../lib/crm/terminology';
import type { Customer, DealStage } from '../../lib/crm/types';

export function CrmCustomerEditPage() {
  const { customerId = '' } = useParams();
  const customer = useCrm().customerById(customerId);
  if (!customer) return <CustomerNotFound />;
  return (
    <CrmFormPage title="Edit customer" backTo={customerPath(customer.id)} backLabel={customer.name}>
      <EditForm key={customer.id} customer={customer} />
    </CrmFormPage>
  );
}

function EditForm({ customer }: { customer: Customer }) {
  const { updateCustomer } = useCrm();
  const navigate = useNavigate();
  const form = useCrmSubmit();
  const [initial] = useState({ name: customer.name, mobile: customer.mobile, company: customer.company ?? '', status: customer.status });
  const [v, setV] = useState(initial);
  const bind = (key: keyof typeof initial) => ({ value: v[key], onChange: (e: { target: { value: string } }) => setV({ ...v, [key]: e.target.value }) });

  function submit() {
    if (!v.name.trim() || !v.mobile.trim()) return;
    void form.submit(() => {
      updateCustomer(customer.id, { name: v.name.trim(), mobile: v.mobile.trim(), company: v.company.trim() || undefined, status: v.status as DealStage });
      return () => navigate(customerPath(customer.id), { replace: true, state: { notice: { text: 'Customer details saved.' } } });
    });
  }

  return (
    <CrmForm page form={form} dirty={JSON.stringify(v) !== JSON.stringify(initial)} submitLabel="Save changes" onSubmit={submit}>
      <Field label="Name" required pattern=".*\S.*" {...bind('name')} />
      <Field label="Mobile" required type="tel" inputMode="tel" pattern=".*\S.*" {...bind('mobile')} />
      <Field label="Company (optional)" {...bind('company')} />
      <SelectField label="Stage" {...bind('status')}>
        {DEAL_STAGES.map((s) => <option key={s} value={s}>{DEAL_STAGE_LABELS[s]}</option>)}
      </SelectField>
    </CrmForm>
  );
}
