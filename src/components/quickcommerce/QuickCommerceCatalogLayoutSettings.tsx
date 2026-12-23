import { useEffect, useState } from 'react';
import { api, ApiError } from '../../lib/api';
import type { CatalogGuestLayout } from '../../lib/catalog-guest-layout';

type Props = {
  locationId: string;
  onSaved?: () => void;
};

export function QuickCommerceCatalogLayoutSettings({ locationId, onSaved }: Props) {
  const [stored, setStored] = useState<CatalogGuestLayout | null>(null);
  const [effective, setEffective] = useState<CatalogGuestLayout>('list');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const hub = await api<{
          catalogGuestLayout?: CatalogGuestLayout | null;
          effectiveCatalogGuestLayout?: CatalogGuestLayout;
        }>(`/api/locations/${locationId}/quickmenu`);
        if (!cancelled) {
          setStored(hub.catalogGuestLayout ?? null);
          setEffective(hub.effectiveCatalogGuestLayout ?? hub.catalogGuestLayout ?? 'list');
          setLoaded(true);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Could not load layout settings');
          setLoaded(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locationId]);

  async function save(next: CatalogGuestLayout) {
    setBusy(true);
    setError(null);
    const prevStored = stored;
    const prevEffective = effective;
    setStored(next);
    setEffective(next);
    try {
      const hub = await api<{
        catalogGuestLayout?: CatalogGuestLayout | null;
        effectiveCatalogGuestLayout?: CatalogGuestLayout;
      }>(`/api/locations/${locationId}/quickmenu`, {
        method: 'PATCH',
        body: { catalogGuestLayout: next },
      });
      setStored(hub.catalogGuestLayout ?? next);
      setEffective(hub.effectiveCatalogGuestLayout ?? next);
      onSaved?.();
    } catch (err) {
      setStored(prevStored);
      setEffective(prevEffective);
      setError(err instanceof ApiError ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) {
    return <p className="text-sm text-muted">Loading catalogue layout…</p>;
  }

  const usingDefault = stored === null;

  return (
    <div className="space-y-3">
      <div>
        <p className="font-semibold text-ink">Guest catalogue layout</p>
        <p className="mt-1 text-sm text-muted">
          How guests see products on your menu link — list rows (like Zomato) or image tiles.
        </p>
        {usingDefault ? (
          <p className="mt-1 text-xs text-muted">
            No override — default for your business type is{' '}
            <span className="font-semibold">{effective === 'tile' ? 'tile' : 'list'}</span> view.
          </p>
        ) : null}
      </div>
      <div
        className="inline-flex rounded-xl border border-line bg-surface-2 p-0.5"
        role="group"
        aria-label="Guest catalogue layout"
      >
        {(['list', 'tile'] as const).map((mode) => {
          const active = effective === mode;
          return (
            <button
              key={mode}
              type="button"
              disabled={busy}
              onClick={() => void save(mode)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize transition ${
                active ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {mode} view
            </button>
          );
        })}
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}