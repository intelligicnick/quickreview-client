import { useNavigate } from 'react-router-dom';
import { CrmFormPage } from '../../components/crm/CrmForm';
import { AddNoteForm } from '../../components/crm/forms/AddNoteForm';
import { crmPath, customerPath } from '../../lib/crm/paths';

export function CrmNoteFormPage() {
  const navigate = useNavigate();
  return (
    <CrmFormPage title="Add note" backTo={crmPath('customers')} backLabel="Customers">
      <AddNoteForm page onDone={(id) => navigate(customerPath(id), { replace: true, state: { notice: { text: 'Note saved.' } } })} />
    </CrmFormPage>
  );
}
