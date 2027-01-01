import { useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../../lib/api';

type ExistingCode = {
  id?: string;
  code: string;
  isMenuQr: boolean | null;
  isPrinted?: boolean;
  batchId?: string;
};

type StockRow = {
  id: string;
  code: string;
};

type Props = {
  locationId: string;
  locationName: string;
  existingCodes: ExistingCode[];
  onAssigned: () => void;
};

function kindLabel(isMenuQr: boolean | null): string {
  if (isMenuQr === true) return 'QuickPick';
  if (isMenuQr === false) return 'Review';
  return 'Revisit';
}

function isDigital(row: ExistingCode): boolean {
  return row.batchId === 'merchant-digital';
}

const PRINTED_WARNING =
  'This standee is already printed. Changing it will stop the current printed QR from working. Continue?';

export function AssignStandeeQr({ locationId, locationName, existingCodes, onAssigned }: Props) {
  const printedStandee = useMemo(
    () => existingCodes.find((row) => row.isPrinted && !isDigital(row)),
    [existingCodes],
  );
  const currentStandee = useMemo(
    () => existingCodes.find((row) => !isDigital(row)),
    [existingCodes],
  );

  const [stock, setStock] = useState<StockRow[]>([]);
  const [codeId, setCodeId] = useState('');
  const [kind, setKind] = useState<'review' | 'menu'>('review');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadStock() {
    try {
      const data = await api<StockRow[]>('/api/admin/qr-codes?unassigned=true&printed=true');
      setStock(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load QR stock');
    }
  }

  useEffect(() => {
    void loadStock();
  }, [locationId]);

  async function assign() {
    if (!codeId) return;
    if (printedStandee && !window.confirm(PRINTED_WARNING)) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/admin/qr-codes/${codeId}/assign`, {
        method: 'POST',
        body: { locationId, kind, replacePrinted: Boolean(printedStandee) },
      });
      setCodeId('');
      await loadStock();
      onAssigned();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not assign standee');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-[var(--admin-radius-ctl)] border border-dashed border-[var(--admin-border)] p-3">
      <p className="admin-label uppercase">{currentStandee ? 'Change standee' : 'Assign printed standee'}</p>
      <p className="admin-meta mt-0.5 text-xs">
        {printedStandee
          ? `${printedStandee.code} is printed. Changing it stops that QR from working.`
          : currentStandee
            ? `${currentStandee.code} is not printed yet, so you can swap it for ${locationName}.`
            : `Spot registration for ${locationName}`}
      </p>
      {printedStandee ? (
        <p className="mt-2 rounded-[var(--admin-radius-ctl)] bg-[var(--admin-danger-soft)] px-2 py-1.5 text-xs text-[var(--admin-danger)]">
          Warning: this merchant already has a printed standee. The old printed QR will stop working after you change it.
        </p>
      ) : null}
      {existingCodes.length > 0 ? (
        <ul className="mt-2 space-y-1 text-sm">
          {existingCodes.map((row) => (
            <li key={row.id ?? row.code}>
              <span className="font-mono-admin font-semibold">{row.code}</span>
              <span className="text-[var(--admin-muted)]">
                {' '}
                · {isDigital(row) ? 'Activation' : kindLabel(row.isMenuQr)}
                {row.isPrinted ? ' · Printed' : ' · Not printed'}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="mt-2 text-xs text-[var(--admin-danger)]">{error}</p> : null}
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <select
          value={codeId}
          onChange={(e) => setCodeId(e.target.value)}
          className="admin-ctl admin-ctl-form px-3 text-sm"
        >
          <option value="">Select code</option>
          {stock.map((row) => (
            <option key={row.id} value={row.id}>
              {row.code}
            </option>
          ))}
        </select>
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as 'review' | 'menu')}
          className="admin-ctl admin-ctl-form px-3 text-sm"
        >
          <option value="review">Review QR</option>
          <option value="menu">QuickPick QR</option>
        </select>
        <button
          type="button"
          disabled={busy || !codeId}
          onClick={() => void assign()}
          className="admin-btn-primary text-sm"
        >
          {currentStandee ? 'Change standee' : 'Assign standee'}
        </button>
      </div>
      {stock.length === 0 && !error ? (
        <p className="admin-meta mt-2 text-xs">No printed unassigned codes in stock.</p>
      ) : null}
    </div>
  );
}
