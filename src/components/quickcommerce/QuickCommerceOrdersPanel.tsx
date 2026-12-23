import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { crmPath } from '../../lib/crm/paths';
import { formatInr } from '../../lib/menu-pricing';
import {
  MENU_ORDER_NEXT_STATUS,
  MENU_ORDER_STATUS_LABEL,
  createCrmSaleFromMenuOrder,
  fetchMenuOrders,
  updateMenuOrderStatus,
  type MenuOrder,
} from '../../lib/menu-orders';

type Props = {
  locationId: string;
};

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function QuickCommerceOrdersPanel({ locationId }: Props) {
  const [orders, setOrders] = useState<MenuOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [crmBusyId, setCrmBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const rows = await fetchMenuOrders(locationId);
      setOrders(rows);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load orders');
    } finally {
      setLoading(false);
    }
  }, [locationId]);

  useEffect(() => {
    setLoading(true);
    void reload();
  }, [reload]);

  async function advanceStatus(order: MenuOrder) {
    const next = MENU_ORDER_NEXT_STATUS[order.status];
    if (!next) return;
    setBusyId(order.id);
    setError(null);
    try {
      const updated = await updateMenuOrderStatus(locationId, order.id, next);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  async function cancelOrder(order: MenuOrder) {
    setBusyId(order.id);
    setError(null);
    try {
      const updated = await updateMenuOrderStatus(locationId, order.id, 'cancelled');
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cancel failed');
    } finally {
      setBusyId(null);
    }
  }

  async function recordInCrm(order: MenuOrder) {
    setCrmBusyId(order.id);
    setError(null);
    try {
      const result = await createCrmSaleFromMenuOrder(locationId, order.id);
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, crmSaleId: result.saleId } : o)),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'CRM handoff failed');
    } finally {
      setCrmBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Loading orders…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          Guest orders appear here when they tap Place order on your menu. Update status as you fulfil
          them.
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void reload();
          }}
          className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-paper"
        >
          Refresh
        </button>
      </div>
      {error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900" role="alert">
          {error}
        </p>
      ) : null}
      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper px-4 py-12 text-center text-sm text-muted">
          No orders yet. Turn on cart and share your menu link — orders appear here when guests
          place them.
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => {
            const next = MENU_ORDER_NEXT_STATUS[order.status];
            const isBusy = busyId === order.id;
            const isCrmBusy = crmBusyId === order.id;
            return (
              <li
                key={order.id}
                className="rounded-2xl border border-line bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                      {MENU_ORDER_STATUS_LABEL[order.status]}
                    </p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-ink">
                      {formatInr(order.totalInr)}
                    </p>
                    <p className="text-xs text-muted">{formatWhen(order.createdAt)}</p>
                    {order.guestMobile ? (
                      <p className="mt-1 text-sm text-ink">Guest: {order.guestMobile}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {next ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void advanceStatus(order)}
                        className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60"
                      >
                        {isBusy ? '…' : `Mark ${MENU_ORDER_STATUS_LABEL[next]}`}
                      </button>
                    ) : null}
                    {order.status !== 'cancelled' && order.status !== 'completed' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void cancelOrder(order)}
                        className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink disabled:opacity-60"
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </div>
                <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
                  {order.lines.map((line, idx) => (
                    <li key={`${line.itemId}-${idx}`} className="flex justify-between gap-2">
                      <span className="text-ink">
                        {line.name}
                        {line.variantLabel ? ` (${line.variantLabel})` : ''} × {line.qty}
                        {line.comboDetail ? (
                          <span className="block text-xs font-normal text-muted">{line.comboDetail}</span>
                        ) : null}
                      </span>
                      <span className="tabular-nums text-muted">
                        {formatInr(line.priceInr * line.qty)}
                      </span>
                    </li>
                  ))}
                </ul>
                {order.note ? (
                  <p className="mt-2 text-sm text-muted">
                    <span className="font-semibold text-ink">Note:</span> {order.note}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  {order.crmSaleId ? (
                    <Link
                      to={crmPath('sales')}
                      className="text-sm font-semibold text-brand hover:underline"
                    >
                      Open sale in CRM
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={isCrmBusy}
                      onClick={() => void recordInCrm(order)}
                      className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"
                    >
                      {isCrmBusy ? 'Creating…' : 'Create sale in CRM'}
                    </button>
                  )}
                  <span className="text-xs text-muted">
                    Sync catalogue in CRM first so lines match your menu prices.
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}