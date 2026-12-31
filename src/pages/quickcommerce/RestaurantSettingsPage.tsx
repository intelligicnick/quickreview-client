import { useEffect, useState } from 'react';
import { ApiError } from '../../lib/api';
import { Link } from 'react-router-dom';
import { useLocationContext } from '../../lib/location-context';
import {
  fetchRestaurantStatus,
  setRestaurantModule,
  type RestaurantSuiteStatus,
} from '../../lib/restaurant/api';

const MODULE_LABELS: Record<string, string> = {
  table_qr: 'Tables & QR',
  waiter_staff: 'Waiters & staff',
  customer_assist: 'Customer assistance',
  kitchen_kot: 'Kitchen & KOT',
  table_billing: 'Table billing',
  reservations: 'Reservations & waitlist',
  menu_schedule: 'Scheduled menus',
  engagement_loyalty: 'Loyalty (Revisit)',
  smart_upsell: 'Smart upsell',
  analytics: 'Analytics',
  quickreview: 'QuickReview link',
  advanced_controls: 'Manager approvals',
  kitchen_kds: 'Kitchen display (KDS)',
  split_billing: 'Split billing',
};

export function RestaurantSettingsPage() {
  const { selected } = useLocationContext();
  const [status, setStatus] = useState<RestaurantSuiteStatus | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!selected?.id) return;
    let cancelled = false;
    setFailed(false);
    void fetchRestaurantStatus(selected.id)
      .then((data) => { if (!cancelled) setStatus(data); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [selected?.id, attempt]);

  async function toggleModule(moduleId: string, enabled: boolean) {
    if (!selected || !status || saving) return;
    setMsg(null);
    setSaving(true);
    try {
      const result = await setRestaurantModule(selected.id, moduleId, enabled);
      if (!result.ok || !result.modules) {
        setMsg(result.reason || 'Could not update module.');
        return;
      }
      setStatus({ ...status, modules: result.modules });
      setMsg(MODULE_LABELS[moduleId] + (enabled ? ' enabled' : ' disabled'));
    } catch (error) {
      setMsg(error instanceof ApiError ? error.message : 'Could not update module. Try again.');
    } finally {
      setSaving(false);
    }
  }

  if (failed) return <p role="alert">Settings couldn’t load. <button className="min-h-11 text-brand underline" onClick={() => setAttempt(attempt + 1)}>Retry</button></p>;
  if (!status) return <p role="status">Loading settings…</p>;

  if (!selected) {
    return <p className="p-4 text-sm text-muted">Select a location.</p>;
  }

  if (!status?.active) {
    return (
      <div className="space-y-3 p-4 text-sm">
        <p>Install the Restaurant Suite from Marketplace first.</p>
        <Link className="text-brand underline" to="/app/marketplace?section=plugins">
          Open plugin store
        </Link>
      </div>
    );
  }

  const modules = status.modules ?? {};

  return (
    <div className="space-y-6 p-4">
      <header>
        <h1 className="text-xl font-semibold">Restaurant settings</h1>
        <p className="text-sm text-muted">{selected.name}</p>
      </header>
      <nav className="flex flex-wrap gap-3 text-sm">
        <Link className="text-brand underline" to="/app/quickcommerce/restaurant/live">
          Live tables
        </Link>
        <Link className="text-brand underline" to="/app/quickcommerce/restaurant/tables">
          Manage tables
        </Link>
        <Link className="text-brand underline" to="/app/quickcommerce">
          QuickPick menu & orders
        </Link>
      </nav>
      {msg ? <p role="status" className="text-sm text-muted">{msg}</p> : null}
      <section>
        <h2 className="text-sm font-semibold">Modules</h2>
        <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
          {Object.entries(MODULE_LABELS).map(([id, label]) => (
            <li key={id} className="flex items-center justify-between gap-3 px-4 py-1 text-sm">
              <span>{label}</span>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox" aria-label={label} disabled={saving} className="h-5 w-5 accent-brand"
                  checked={Boolean(modules[id])}
                  onChange={(e) => void toggleModule(id, e.target.checked)}
                />
                {modules[id] ? 'On' : 'Off'}
              </label>
            </li>
          ))}
        </ul>
      </section>
      {status.usageGuide ? (
        <section>
          <h2 className="text-sm font-semibold">How to use</h2>
          <pre className="mt-2 max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-paper p-4 text-xs leading-relaxed">
            {status.usageGuide}
          </pre>
        </section>
      ) : null}
    </div>
  );
}