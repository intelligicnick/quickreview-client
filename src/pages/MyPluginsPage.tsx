import { Navigate } from 'react-router-dom';

/** My plugins lives under Marketplace. */
export function MyPluginsPage() {
  return <Navigate to="/app/marketplace?section=my-plugins" replace />;
}