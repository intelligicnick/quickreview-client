import { useSearchParams } from 'react-router-dom';
import { AddSaleForm } from '../../components/crm/forms/AddSaleForm';

export function CrmSaleFormPage() {
  const [params] = useSearchParams();
  const customer = params.get('customer') ?? undefined;
  return <AddSaleForm key={customer ?? ''} presetCustomerId={customer} />;
}
