import { useState } from 'react';
import { api, ApiError } from '../../lib/api';
import { formatInr } from '../../lib/menu-pricing';
import type { MenuOrder } from '../../lib/menu-orders';

type Review = {
  orders: Pick<MenuOrder, 'id' | 'lines' | 'totalInr'>[];
  bill: { id: string; totalInr: number; tipInr: number; orderIds: string[] } | null;
  changed: boolean;
  totalInr: number;
};

type Props = { locationId: string; sessionId: string; label: string; onPaid: () => void };

export function TableBill({ locationId, sessionId, label, onPaid }: Props) {
  const [review, setReview] = useState<Review>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const base = `/api/locations/${locationId}/restaurant`;
  const path = `${base}/sessions/${sessionId}/bill`;
  const bill = review?.bill;
  const amount = formatInr((review?.totalInr ?? 0) + (bill?.tipInr ?? 0));

  async function run(action: 'review' | 'generate' | 'settle') {
    if (busy) return;
    if (action === 'settle' && !window.confirm(
      `Confirm receipt of ${amount} for table ${label}? This completes the billed orders and closes the table.`,
    )) return;
    setBusy(true);
    setError('');
    try {
      const body = { reviewedOrderIds: review?.orders.map((order) => order.id) };
      if (action === 'settle' && bill) {
        await api(`${base}/bills/${bill.id}/settle`, { method: 'POST', body });
        setReview(undefined);
        onPaid();
        return;
      }
      if (action === 'generate') await api(path, { method: 'POST', body });
      setReview(await api<Review>(path));
    } catch (err) {
      setReview(undefined);
      setError(err instanceof ApiError ? err.message : 'Couldn’t confirm bill status. Review again before continuing.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 border-t border-line pt-2 text-sm">
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button type="button" disabled={busy} className="min-h-11 font-semibold text-brand"
        onClick={() => void run('review')}>
        {busy ? 'Updating…' : review ? 'Refresh bill' : 'Review bill'}
      </button>
      {review && (
        <div className="space-y-3">
          {review.changed && bill && (
            <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">
              Orders changed since the {formatInr(bill.totalInr)} subtotal. Check the current items and regenerate before taking payment.
            </p>
          )}
          {!review.orders.length && <p>No orders to bill.</p>}
          <ul className="divide-y divide-line">
            {review.orders.map((order) => (
              <li key={order.id} className="py-2">
                {bill && !bill.orderIds.includes(order.id) && <strong>New order</strong>}
                {order.lines.map((line, index) => (
                  <div key={index} className="flex justify-between gap-2">
                    <span className="min-w-0 break-words">
                      {line.qty} × {line.name}
                      {line.variantLabel ? ` (${line.variantLabel})` : ''}
                      {line.extras?.length
                        ? ` — ${line.extras.map((row) => (row.priceInr > 0 ? `${row.name} +${formatInr(row.priceInr)}` : row.name)).join(', ')}`
                        : ''}
                    </span>
                    <span>{formatInr(line.priceInr * line.qty)}</span>
                  </div>
                ))}
              </li>
            ))}
          </ul>
          {Boolean(bill?.tipInr) && <p>Tip {formatInr(bill!.tipInr)}</p>}
          <p className="font-semibold">Total {amount}</p>
          {review.orders.length > 0 && (
            <button type="button" disabled={busy}
              className="min-h-11 w-full rounded-lg bg-brand px-3 font-semibold text-white disabled:opacity-60"
              onClick={() => void run(bill && !review.changed ? 'settle' : 'generate')}>
              {review.changed ? 'Regenerate bill' : bill ? 'Mark as paid' : 'Generate bill'}
            </button>
          )}
          <button type="button" className="min-h-11 text-muted underline" disabled={busy}
            onClick={() => setReview(undefined)}>Close review</button>
        </div>
      )}
    </div>
  );
}
