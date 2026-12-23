import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCrmCreateDrawer } from '../../components/crm/CrmCreateDrawer';
import { crmPath } from '../../lib/crm/paths';

/** Deep link: opens the follow-up drawer and returns to follow-ups or the customer profile. */
export function CrmFollowUpFormPage() {
  const { openFollowUp } = useCrmCreateDrawer();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const customerId = params.get('customer') ?? undefined;
  const rescheduleId = params.get('reschedule') ?? undefined;

  useEffect(() => {
    openFollowUp(customerId, { rescheduleId });
    const back = customerId ? crmPath(`customers/${customerId}`) : crmPath('follow-ups');
    navigate(back, { replace: true });
  }, [customerId, rescheduleId, openFollowUp, navigate]);

  return null;
}