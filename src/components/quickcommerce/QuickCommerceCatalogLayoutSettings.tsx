import { useState } from 'react';
import { api } from '../../lib/api';
import type { CatalogGuestLayout } from '../../lib/catalog-guest-layout';
import { Alert, Segmented } from '../ui';
import { useMutation } from './catalog-ui';

type Layout = { catalogGuestLayout?: CatalogGuestLayout | null; effectiveCatalogGuestLayout?: CatalogGuestLayout };

export function QuickCommerceCatalogLayoutSettings({ locationId, initial, onSaved }: {
  locationId: string; initial: Layout; onSaved?: (message?: string) => void;
}) {
  const [stored, setStored] = useState(initial.catalogGuestLayout ?? null);
  const [effective, setEffective] = useState(initial.effectiveCatalogGuestLayout ?? stored ?? 'list');
  const { busy, error, run } = useMutation();

  function save(next: CatalogGuestLayout) {
    if (busy || (next === effective && stored)) return;
    const previous = effective;
    setEffective(next);
    void run(async () => {
      try {
        const hub = await api<Layout>(`/api/locations/${locationId}/quickmenu?compact=1`, { method: 'PATCH', body: { catalogGuestLayout: next } });
        setStored(hub.catalogGuestLayout ?? next);
        setEffective(hub.effectiveCatalogGuestLayout ?? next);
        onSaved?.('Layout updated');
      } catch (err) {
        setEffective(previous);
        throw err;
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-ink">Layout</h3>
          <p className="text-[13px]/[19px] text-muted">
            Show items as list rows or image tiles.{stored === null && ` Your business type uses ${effective} view by default.`}
          </p>
        </div>
        <fieldset disabled={busy} aria-busy={busy} className="flex shrink-0">
          <Segmented aria-label="Guest layout" className="max-sm:flex-1" value={effective} onChange={save}
            options={[{ id: 'list', label: 'List' }, { id: 'tile', label: 'Tiles' }]} />
        </fieldset>
      </div>
      {error && <Alert variant="error">{error}</Alert>}
    </div>
  );
}
