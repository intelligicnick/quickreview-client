import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { Alert, Button } from '../ui';
import { errorText, SwitchRow } from './catalog-ui';

type Props = {
  locationId: string;
  compact?: boolean;
  initialEnabled?: boolean;
  onSaved?: () => void;
};

export function saveCartEnabled(locationId: string, menuCartEnabled: boolean) {
  return api<{ menuCartEnabled?: boolean }>(`/api/locations/${locationId}/quickmenu?compact=1`, { method: 'PATCH', body: { menuCartEnabled } });
}

export function QuickCommerceCartSettings({ locationId, compact, initialEnabled, onSaved }: Props) {
  const [enabled, setEnabled] = useState(initialEnabled ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(initialEnabled != null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (initialEnabled != null) {
      setEnabled(initialEnabled);
      return;
    }
    let cancelled = false;
    setLoaded(false);
    setFailed(false);
    setError(null);
    api<{ menuCartEnabled?: boolean }>(`/api/locations/${locationId}/quickmenu/workspace`)
      .then((hub) => {
        if (cancelled) return;
        setEnabled(Boolean(hub.menuCartEnabled));
        setLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(errorText(err, 'Could not load QuickPick settings'));
        setFailed(true);
      });
    return () => { cancelled = true; };
  }, [locationId, initialEnabled, attempt]);

  async function save(next: boolean) {
    setBusy(true);
    setError(null);
    setSaved(false);
    const prev = enabled;
    setEnabled(next);
    try {
      const hub = await saveCartEnabled(locationId, next);
      setEnabled(Boolean(hub.menuCartEnabled));
      setSaved(true);
      onSaved?.();
    } catch (err) {
      setEnabled(prev);
      setError(errorText(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  }

  if (failed) {
    return (
      <Alert variant="error">
        <span className="flex flex-wrap items-center justify-between gap-2">{error}
          <Button size="sm" variant="secondary" onClick={() => setAttempt(attempt + 1)}>Try again</Button></span>
      </Alert>
    );
  }
  if (!loaded) return <p role="status" className="text-sm text-muted">Loading cart settings…</p>;

  return (
    <div className={compact ? 'flex flex-col gap-2' : 'flex flex-col gap-3'}>
      <SwitchRow title="Taking orders" hint="Guests can add items and place orders from your menu. Orders show up under the Orders tab."
        checked={enabled} disabled={busy} onChange={(next) => void save(next)} />
      <p role="status" className={busy || saved ? 'text-xs/[17px] text-muted' : 'sr-only'}>{busy ? 'Saving…' : saved ? 'Saved' : ''}</p>
      {error ? <Alert variant="error">{error}</Alert> : null}
      {!compact ? (
        <p className="text-xs text-muted">
          Also editable under <Link to="/app/quickcommerce?tab=unavailable" className="font-semibold text-brand">Availability in QuickPick</Link>.
        </p>
      ) : null}
    </div>
  );
}
