import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCrmCreateDrawer } from '../../components/crm/CrmCreateDrawer';
import { crmPath } from '../../lib/crm/paths';

/** Deep link: opens the sale drawer and returns to sales or the customer profile. */
export function CrmSaleFormPage() {
  const { openSale } = useCrmCreateDrawer();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const customerId = params.get('customer') ?? undefined;

  useEffect(() => {
    openSale(customerId);
    const back = customerId ? crmPath(`customers/${customerId}`) : crmPath('sales');
    navigate(back, { replace: true });
  }, [customerId, openSale, navigate]);

  return null;
}