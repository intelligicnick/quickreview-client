import { Navigate } from 'react-router-dom';

/** Plugin store lives under Marketplace. */
export function PluginStorePage() {
  return <Navigate to="/app/marketplace?section=plugins" replace />;
}