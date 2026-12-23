import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCrmCreateDrawer } from '../../components/crm/CrmCreateDrawer';
import { crmPath } from '../../lib/crm/paths';

/** Deep link: opens the payment drawer and returns to sales or the customer profile. */
export function CrmPaymentFormPage() {
  const { openPayment } = useCrmCreateDrawer();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const customerId = params.get('customer') ?? undefined;
  const saleId = params.get('sale') ?? undefined;

  useEffect(() => {
    openPayment(customerId, saleId);
    const back = customerId ? crmPath(`customers/${customerId}`) : crmPath('sales');
    navigate(back, { replace: true });
  }, [customerId, saleId, openPayment, navigate]);

  return null;
}