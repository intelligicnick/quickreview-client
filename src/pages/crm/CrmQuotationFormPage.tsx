import { FileX } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { CrmSubpage } from '../../components/crm/CrmSubpage';
import { AddQuotationForm } from '../../components/crm/forms/AddQuotationForm';
import { EmptyState } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { crmPath } from '../../lib/crm/paths';
import { canEditDoc } from '../../lib/crm/view';

/** `?customer=<id>` preselects a customer; `?edit=<id>` edits a quotation or invoice. */
export function CrmQuotationFormPage() {
  const [params] = useSearchParams();
  const { state } = useCrm();
  const editId = params.get('edit');
  const customer = params.get('customer') ?? undefined;
  const doc = editId ? state.quotations.find((q) => q.id === editId) : undefined;

  if (editId && (!doc || !canEditDoc(doc))) {
    return (
      <CrmSubpage title="Edit document" backTo={crmPath('quotations')} backLabel="Quotations">
        <EmptyState icon={<FileX />} title={doc ? 'Paid invoices can’t be edited' : 'Document not found'}
          description={doc ? 'Undo the payment first if you need to change it.' : 'It may have been removed, or the link is wrong.'}
          action={<Link to={crmPath(doc ? 'invoices' : 'quotations')} className="ui-btn">{doc ? 'View invoices' : 'View quotations'}</Link>} />
      </CrmSubpage>
    );
  }
  return <AddQuotationForm key={params.toString()} presetCustomerId={customer} editDoc={doc} />;
}
