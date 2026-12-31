import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { LocationStatus, SubpageHeader, tableFix, textLink } from '../components/settings/shared';
import { Button, EmptyState, ResponsiveTable } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { useLocationContext } from '../lib/location-context';
import type { Business, Location } from '../lib/types';

type Row = Location & { businessName: string };

export function LocationsPage() {
  const { selected, setSelectedId } = useLocationContext();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const businesses = await api<Business[]>('/api/businesses');
        const lists = await Promise.all(
          businesses.map(async (business) => {
            const locations = await api<Location[]>(`/api/businesses/${business.id}/locations`);
            return locations.map((location) => ({ ...location, businessName: business.name }));
          }),
        );
        if (!cancelled) setRows(lists.flat());
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load locations');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [attempt]);

  const open = (row: Row) => (
    <Button variant="secondary" size="sm" aria-label={`${row.id === selected?.id ? 'Open' : 'Select'} ${row.name} and open dashboard`}
      onClick={() => { setSelectedId(row.id); navigate('/app'); }}>
      {row.id === selected?.id ? 'Open' : 'Select'}
    </Button>
  );
  const business = (row: Row) => <Link className={textLink} to={`/app/businesses/${row.businessId}`}>{row.businessName}</Link>;

  return (
    <div>
      <SubpageHeader back="/app/settings?tab=business" backLabel="Settings" title="Locations"
        description="View the locations for all your businesses." />
      <div className={tableFix}>
        <ResponsiveTable label="Locations" loading={loading} error={error} onRetry={() => setAttempt((n) => n + 1)}
          empty={!rows.length && (
            <EmptyState icon={<MapPin />} title="No locations yet" description="Locations you add to a business show up here."
              action={<Link to="/app/businesses" className="ui-btn ui-btn-primary">Create a business first</Link>} />
          )}
          mobileRows={rows.map((row) => (
            <li key={row.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{row.name}</p><LocationStatus status={row.status} /></div>
                {business(row)}
              </div>
              {open(row)}
            </li>
          ))}>
          <thead>
            <tr>
              <th scope="col">Location</th>
              <th scope="col">Business</th>
              <th scope="col">Status</th>
              <th scope="col" className="text-right">Dashboard</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td><strong>{row.name}</strong>{row.address && <p className="text-[13px]/[19px] text-muted">{row.address}</p>}</td>
                <td>{business(row)}</td>
                <td><LocationStatus status={row.status} /></td>
                <td className="text-right">{open(row)}</td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>
    </div>
  );
}
