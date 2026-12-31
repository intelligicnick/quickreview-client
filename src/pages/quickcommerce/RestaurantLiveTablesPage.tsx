import { useEffect, useState } from 'react';
import { TableBill } from './TableBill';
import { ApiError } from '../../lib/api';
import { Link } from 'react-router-dom';
import { useLocationContext } from '../../lib/location-context';
import { fetchLiveTables, type LiveTableCard } from '../../lib/restaurant/api';

export function RestaurantLiveTablesPage() {
  const { selected } = useLocationContext();
  const [rows, setRows] = useState<LiveTableCard[]>([]);

  const [paid, setPaid] = useState('');
  const [busy, setBusy] = useState(true);
  const [failure, setFailure] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setBusy(true);
    setFailure('');
    void fetchLiveTables(selected.id)
      .then((data) => { if (!cancelled) setRows(data); })
      .catch((err) => {
        if (!cancelled) setFailure(err instanceof ApiError ? err.message : 'Couldn’t refresh tables.');
      })
      .finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [selected?.id, revision]);

  if (!selected) {
    return <p className="text-sm text-muted">Select a location first.</p>;
  }

  return (
    <div className="space-y-4 p-4">
      <header>
        <h1 className="text-xl font-semibold">Live tables</h1>
        <p className="text-sm text-muted">{selected.name}</p>
      </header>
      <nav className="flex flex-wrap gap-2 text-sm">
        <button className="min-h-11 rounded-lg bg-brand px-4 font-semibold text-white" disabled={busy} onClick={() => setRevision(revision + 1)}>
          {busy ? 'Refreshing…' : 'Refresh'}
        </button>
        <Link className="inline-flex min-h-11 items-center text-brand underline" to="/app/quickcommerce/restaurant/tables">
          Manage tables
        </Link>
        <Link className="inline-flex min-h-11 items-center text-brand underline" to="/app/quickcommerce/restaurant/waiter">
          Guest requests
        </Link>
        <Link className="inline-flex min-h-11 items-center text-brand underline" to="/app/quickcommerce/restaurant/settings">
          Restaurant settings
        </Link>
      </nav>
      {paid && <p role="status" className="text-sm text-green-700">{paid}</p>}
      {failure ? <p role="alert" className="text-sm text-red-700">{failure}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((t) => (
          <div
            key={t.id}
            className="rounded-xl border border-line bg-surface p-4 shadow-sm"
          >
            <div className="break-all text-lg font-medium">Table {t.label}</div>
            <p className="text-xs text-muted capitalize">{t.floorStatus.replace(/_/g, ' ')}</p>
            <p className="mt-2 text-sm">
              Bill ₹{t.billInr} · {t.activeOrderCount} open orders
            </p>
            {t.billingEnabled && t.sessionId && (
              <TableBill key={t.sessionId} sessionId={t.sessionId} locationId={selected.id} label={t.label}
                onPaid={() => {
                  setPaid('Table ' + t.label + ' paid and closed.');
                  setRevision((n) => n + 1);
                }} />
            )}
          </div>
        ))}
      </div>
      {!busy && rows.length === 0 && !failure ? (
        <p className="text-sm text-muted">No tables yet. Add tables under Manage tables.</p>
      ) : null}
    </div>
  );
}