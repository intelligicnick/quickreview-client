import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useLocationContext } from '../../lib/location-context';
import { useRestaurantSuite } from '../../hooks/useRestaurantSuite';

export function RequireRestaurantSuite({ children }: { children: ReactNode }) {
  const { selected } = useLocationContext();
  const { active, loading, failed, retry } = useRestaurantSuite(selected?.id ?? null);

  if (!selected) {
    return <p className="p-4 text-sm text-muted">Select a location first.</p>;
  }
  if (loading) {
    return <p className="p-4 text-sm text-muted">Loading restaurant tools…</p>;
  }
  if (failed) {
    return <p role="alert" className="text-sm">Couldn’t load restaurant tools. Check your access.{' '}
      <button className="min-h-11 font-semibold text-brand underline" onClick={retry}>Retry</button>
    </p>;
  }
  if (!active) {
    return (
      <div className="space-y-2 p-4 text-sm">
        <p>Install and activate the Restaurant Suite plugin for this business.</p>
        <Link className="text-brand underline" to="/app/my-plugins">
          My plugins
        </Link>
      </div>
    );
  }
  return <Fragment key={selected.id}>{children}</Fragment>;
}