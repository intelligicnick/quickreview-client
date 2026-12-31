import { Navigate, Outlet } from 'react-router-dom';
import { useCrm } from '../../lib/crm/context';
import { crmPath } from '../../lib/crm/paths';

export function RequireCrmOnboarding() {
  const { state } = useCrm();
  return state.profile?.onboardedAt ? <Outlet /> : <Navigate to={crmPath('onboarding')} replace />;
}
