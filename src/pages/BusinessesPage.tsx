import { useCallback, useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';
import { GoogleImportPanel } from '../components/GoogleImportPanel';
import { SubpageHeader } from '../components/settings/shared';
import { EmptyState, ErrorState, ListRow, LoadingState, Panel } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { initialsFromName } from '../lib/initials';
import { useLocationContext } from '../lib/location-context';
import type { Business } from '../lib/types';

export function BusinessesPage() {
  const { refresh: refreshLocations } = useLocationContext();
  const [businesses, setBusinesses] = useState<Business[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setBusinesses(await api<Business[]>('/api/businesses'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load businesses');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const importer = (
    <GoogleImportPanel onImported={() => { void load(); void refreshLocations(); }} />
  );
  const list = error ? <Panel flush><ErrorState title="Businesses didn’t load" description={error} onRetry={() => void load()} /></Panel>
    : !businesses ? <Panel flush><LoadingState label="Loading businesses" /></Panel>
    : businesses.length === 0 ? <EmptyState icon={<Building2 />} title="No businesses yet" description="Import your shop from Google to get started." />
    : (
      <Panel flush title="Your businesses">
        <ul className="divide-y divide-line">
          {businesses.map((business) => (
            <ListRow key={business.id} to={`/app/businesses/${business.id}`} leading={initialsFromName(business.name)}
              title={business.name} subtitle={business.category || 'No category yet'} />
          ))}
        </ul>
      </Panel>
    );

  return (
    <div>
      <SubpageHeader back="/app/settings?tab=business" backLabel="Settings" title="Businesses"
        description="Manage the businesses and locations in your workspace." />
      <div className="flex flex-wrap items-start gap-4 md:gap-6">
        <div className="min-w-0 flex-[1_1_420px]">{importer}</div>
        <div className="min-w-0 flex-[1_1_360px]">{list}</div>
      </div>
    </div>
  );
}
