import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CrmFormField, CrmPanel, CrmSubmitButton, CrmSubpage } from '../../components/crm/CrmSubpage';
import { crmPath } from '../../lib/crm/paths';
import { DEAL_STAGE_LABELS } from '../../lib/crm/terminology';
import { useCrm } from '../../lib/crm/context';
import type { DealStage } from '../../lib/crm/types';

export function CrmCustomerEditPage() {
  const { customerId } = useParams();
  const { customerById, updateCustomer } = useCrm();
  const navigate = useNavigate();
  const customer = customerId ? customerById(customerId) : undefined;

  const [name, setName] = useState(customer?.name ?? '');
  const [mobile, setMobile] = useState(customer?.mobile ?? '');
  const [company, setCompany] = useState(customer?.company ?? '');
  const [status, setStatus] = useState<DealStage>(customer?.status ?? 'new');

  if (!customer) {
    return (
      <CrmSubpage backTo={crmPath('customers')} backLabel="Customers" title="Customer">
        <p className="text-sm text-muted">Not found.</p>
      </CrmSubpage>
    );
  }

  const id = customer.id;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    updateCustomer(id, {
      name: name.trim(),
      mobile: mobile.trim(),
      company: company.trim() || undefined,
      status,
    });
    navigate(crmPath(`customers/${id}`), { replace: true });
  }

  return (
    <CrmSubpage
      backTo={crmPath(`customers/${customer.id}`)}
      backLabel="Profile"
      title="Edit customer"
    >
      <CrmPanel>
        <form onSubmit={submit} className="space-y-4">
          <CrmFormField label="Name" required>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} required />
          </CrmFormField>
          <CrmFormField label="Mobile" required>
            <input className="field" value={mobile} onChange={(e) => setMobile(e.target.value)} required />
          </CrmFormField>
          <CrmFormField label="Company">
            <input className="field" value={company} onChange={(e) => setCompany(e.target.value)} />
          </CrmFormField>
          <CrmFormField label="Deal stage">
            <select className="field" value={status} onChange={(e) => setStatus(e.target.value as DealStage)}>
              {Object.entries(DEAL_STAGE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </CrmFormField>
          <CrmSubmitButton>Save changes</CrmSubmitButton>
        </form>
      </CrmPanel>
    </CrmSubpage>
  );
}