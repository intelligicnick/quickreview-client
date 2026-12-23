import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../../lib/api';
import { ToggleSwitch } from './ToggleSwitch';

type Props = {
  locationId: string;
  compact?: boolean;
};

export function QuickCommerceCartSettings({ locationId, compact }: Props) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const hub = await api<{ menuCartEnabled?: boolean }>(`/api/locations/${locationId}/quickmenu`);
        if (!cancelled) {
          setEnabled(Boolean(hub.menuCartEnabled));
          setLoaded(true);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Could not load Quick Commerce settings');
          setLoaded(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locationId]);

  async function save(next: boolean) {
    setBusy(true);
    setError(null);
    const prev = enabled;
    setEnabled(next);
    try {
      const hub = await api<{ menuCartEnabled?: boolean }>(`/api/locations/${locationId}/quickmenu`, {
        method: 'PATCH',
        body: { menuCartEnabled: next },
      });
      setEnabled(Boolean(hub.menuCartEnabled));
    } catch (err) {
      setEnabled(prev);
      setError(err instanceof ApiError ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) {
    return <p className="text-sm text-muted">Loading cart settings…</p>;
  }

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-ink">Cart & place order</p>
          <p className="mt-1 text-sm text-muted">
            Guests can add items and place orders from your menu. Orders show up under the Orders tab.
          </p>
        </div>
        <ToggleSwitch
          checked={enabled}
          disabled={busy}
          label={enabled ? 'On' : 'Off'}
          onChange={(next) => void save(next)}
        />
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {!compact ? (
        <p className="text-xs text-muted">
          Also editable from{' '}
          <Link to="/app/quickcommerce" className="font-semibold text-brand">
            QuickCommerce → QR & link
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}