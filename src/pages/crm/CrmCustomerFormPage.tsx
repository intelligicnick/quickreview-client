import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCrmActions } from '../../components/crm/CrmActions';
import { crmPath } from '../../lib/crm/paths';

/** Deep link: opens the create drawer and returns to the customers tab. */
export function CrmCustomerFormPage() {
  const { openCustomer } = useCrmActions();
  const navigate = useNavigate();

  useEffect(() => {
    openCustomer();
    navigate(crmPath('customers'), { replace: true });
  }, [openCustomer, navigate]);

  return null;
}