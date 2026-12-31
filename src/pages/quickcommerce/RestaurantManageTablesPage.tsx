import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api';
import { Link } from 'react-router-dom';
import { useLocationContext } from '../../lib/location-context';
import {
  createRestaurantTable,
  fetchRestaurantTables,
  rotateRestaurantTableToken,
} from '../../lib/restaurant/api';

export function RestaurantManageTablesPage() {
  const { selected } = useLocationContext();
  const [tables, setTables] = useState<
    Array<{
      id: string;
      label: string;
      capacity: number;
      qrToken: string;
      guestMenuUrl?: string;
    }>
  >([]);
  const [label, setLabel] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const [busy, setBusy] = useState(true);
  const [failure, setFailure] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setBusy(true);
    setFailure('');
    void fetchRestaurantTables(selected.id)
      .then((data) => { if (!cancelled) setTables(data); })
      .catch((err) => {
        if (!cancelled) setFailure(err instanceof ApiError ? err.message : 'Couldn’t refresh tables.');
      })
      .finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [selected?.id, revision]);

  async function save(tableId?: string) {
    if (!selected || busy) return;
    setMsg(null);
    setFailure('');
    setBusy(true);
    try {
      if (tableId) {
        await rotateRestaurantTableToken(selected.id, tableId);
        setTables((rows) => rows.filter((row) => row.id !== tableId));
        setMsg('QR link replaced. Update the printed code before guests use it.');
      } else {
        await createRestaurantTable(selected.id, { label: label.trim(), capacity: 4 });
        setLabel('');
        setMsg('Table added.');
      }
      setRevision((n) => n + 1);
    } catch (err) {
      setFailure(err instanceof ApiError ? err.message : 'Couldn’t save changes. Try again.');
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (label.trim()) void save();
  }

  if (!selected) {
    return <p className="text-sm text-muted">Select a location first.</p>;
  }

  return (
    <div className="space-y-4 p-4">
      <Link className="text-sm text-brand underline" to="/app/quickcommerce/restaurant/live">
        ← Live tables
      </Link>
      <h1 className="text-xl font-semibold">Manage tables</h1>
      <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
        <input
          required maxLength={32} disabled={busy} aria-label="Table number or name"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-base"
          placeholder="Table number or name"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button
          type="submit" disabled={busy || !label.trim()}
          className="min-h-11 rounded-lg disabled:opacity-60 bg-brand px-4 py-2 text-sm font-medium text-white"
        >
          Add table
        </button>
      </form>
      {failure && <p role="alert" className="text-sm text-red-700">{failure} <button className="min-h-11 underline" onClick={() => setRevision(revision + 1)}>Reload tables</button></p>}
      {!busy && !failure && !tables.length && <p className="text-sm text-muted">Add your first table to create its guest menu link.</p>}
      {busy && <p role="status" className="text-sm text-muted">Updating tables…</p>}
      {msg ? <p role="status" className="text-sm text-muted">{msg}</p> : null}
      <ul className="divide-y divide-line rounded-xl border border-line">
        {tables.map((t) => (
          <li key={t.id} className="space-y-2 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-all">
                Table {t.label} · seats {t.capacity}
              </span>
              <button
                type="button"
                disabled={busy} className="min-h-11 text-sm text-brand underline"
                onClick={() => {
                  if (window.confirm('Replace the QR link for table ' + t.label + '? The current printed QR code will stop working.')) {
                    void save(t.id);
                  }
                }}
              >
                Replace QR link
              </button>
            </div>
            {t.guestMenuUrl ? (
              <p className="text-xs text-muted break-all">
                Guest URL:{' '}
                <a className="text-brand underline" href={t.guestMenuUrl}>
                  {t.guestMenuUrl}
                </a>
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}