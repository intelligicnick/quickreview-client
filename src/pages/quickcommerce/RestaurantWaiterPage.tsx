import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocationContext } from '../../lib/location-context';
import { ApiError } from '../../lib/api';
import {
  completeAssistance, fetchLiveTables, fetchPendingAssistance, type AssistanceRequest,
} from '../../lib/restaurant/api';

export function RestaurantWaiterPage() {
  const { selected } = useLocationContext();
  if (!selected) return <p>Select a location to view guest requests.</p>;
  return <GuestRequests key={selected.id} locationId={selected.id} name={selected.name} />;
}

function GuestRequests({ locationId, name }: { locationId: string; name: string }) {
  const [rows, setRows] = useState<(AssistanceRequest & { label: string })[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setBusy(true);
    setError('');
    setMessage('');
    void Promise.all([fetchLiveTables(locationId), fetchPendingAssistance(locationId)])
      .then(([tables, requests]) => {
        if (cancelled) return;
        const labels = new Map(tables.map((table) => [table.id, table.label]));
        setRows(requests.map((row) => ({ ...row, label: labels.get(row.tableId) ?? 'unavailable' })));
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof ApiError ? e.message : 'Couldn’t refresh guest requests.');
      })
      .finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [locationId, revision]);

  async function complete(row: AssistanceRequest) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await completeAssistance(locationId, row.id);
      setRows((items) => items.filter((item) => item.id !== row.id));
      setMessage('Request completed.');
    } catch {
      setError('Couldn’t complete the request. Refresh and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Link className="text-sm font-semibold text-brand" to="/app/quickcommerce/restaurant/live">← Live tables</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Guest requests</h1>
          <p className="text-sm text-muted">{name} · Oldest first</p>
        </div>
        <button type="button" disabled={busy} onClick={() => setRevision(revision + 1)}
          className="min-h-11 rounded-lg border border-line bg-white px-4 text-sm font-semibold disabled:opacity-60">
          {busy ? 'Working…' : 'Refresh'}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <p role="status" className="text-sm text-muted">
        {message} {!error && !busy && !rows.length && 'No pending requests. Refresh to check for new ones.'}
      </p>
      <ul className="divide-y divide-line rounded-xl bg-white">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0 break-words">
              <h2 className="font-semibold">Table {row.label} · {row.requestType.replace(/_/g, ' ')}</h2>
              {row.customText && <p className="text-sm">{row.customText}</p>}
              <time className="text-sm text-muted" dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleString()}</time>
            </div>
            <button type="button" disabled={busy} onClick={() => void complete(row)}
              className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60">
              Mark complete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
