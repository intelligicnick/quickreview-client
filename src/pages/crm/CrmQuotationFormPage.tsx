import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCrmCreateDrawer } from '../../components/crm/CrmCreateDrawer';
import { crmPath } from '../../lib/crm/paths';

/** Deep link: opens the create drawer and returns to quotations or the customer profile. */
export function CrmQuotationFormPage() {
  const { openQuotation } = useCrmCreateDrawer();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const customerId = params.get('customer') ?? undefined;

  useEffect(() => {
    openQuotation(customerId);
    const back = customerId ? crmPath(`customers/${customerId}`) : crmPath('quotations');
    navigate(back, { replace: true });
  }, [customerId, openQuotation, navigate]);

  return null;
}