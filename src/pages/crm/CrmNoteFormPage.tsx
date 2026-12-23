import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CrmFormField, CrmPanel, CrmSubmitButton, CrmSubpage, crmSecondaryLinkClass } from '../../components/crm/CrmSubpage';
import { crmPath } from '../../lib/crm/paths';
import { useCrm } from '../../lib/crm/context';

export function CrmNoteFormPage() {
  const { state, addNote } = useCrm();
  const navigate = useNavigate();
  const [customerId, setCustomerId] = useState('');
  const [text, setText] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId || !text.trim()) return;
    addNote(customerId, text.trim());
    navigate(crmPath(`customers/${customerId}`), { replace: true });
  }

  return (
    <CrmSubpage backTo={crmPath('customers')} backLabel="Customers" title="Add note">
      <CrmPanel>
        <form onSubmit={submit} className="space-y-4">
          <CrmFormField label="Customer" required>
            <select className="field" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              <option value="">Select</option>
              {state.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </CrmFormField>
          <CrmFormField label="Note" required>
            <textarea className="field min-h-32" value={text} onChange={(e) => setText(e.target.value)} required />
          </CrmFormField>
          <CrmSubmitButton>Save note</CrmSubmitButton>
          <Link to={crmPath('customers')} className={crmSecondaryLinkClass}>
            Cancel
          </Link>
        </form>
      </CrmPanel>
    </CrmSubpage>
  );
}