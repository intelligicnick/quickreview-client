import { Package } from 'lucide-react';
import { useState } from 'react';
import { formatInr, formatShortDate } from '../../lib/crm/format';
import { Dialog, ListRow, Panel, StatusPill } from '../ui';
import type { StatusPillVariant } from '../ui/StatusPill';
import { RowIcon } from './shared';
import type { Order } from './types';

const STATUS: Record<string, [string, StatusPillVariant]> = {
  PLACED: ['Placed', 'pending'],
  CONFIRMED: ['Confirmed', 'offer'],
  IN_PRODUCTION: ['In production', 'offer'],
  SHIPPED: ['Shipped', 'offer'],
  DELIVERED: ['Delivered', 'active'],
  CANCELLED: ['Cancelled', 'expired'],
};

const isPending = (order: Order) => Boolean(order.pendingPaymentId) || order.status === 'PLACED';

function OrderStatus({ order }: { order: Order }) {
  const [label, variant] = STATUS[order.status] ?? [order.status, 'neutral'];
  return <StatusPill variant={variant} label={label} />;
}

const PendingNote = ({ order }: { order: Order }) =>
  isPending(order) ? <p className="mt-1 text-xs/[17px] text-amber-800">Payment pending confirmation</p> : null;

function OrderName({ order }: { order: Order }) {
  return (
    <>
      <p className="font-semibold text-ink">{order.designName}</p>
      {order.productName && order.productName !== order.designName && <p className="text-[13px]/[19px] text-muted">{order.productName}</p>}
    </>
  );
}

export function HardwareOrders({ orders, mobile }: { orders: Order[]; mobile: boolean }) {
  const [open, setOpen] = useState(false);

  if (mobile) {
    const pending = orders.filter(isPending).length;
    const summary = orders.length === 0
      ? 'No hardware orders yet'
      : `${orders.length} ${orders.length === 1 ? 'order' : 'orders'}${pending ? `, ${pending} awaiting payment confirmation` : ''}`;
    return (
      <>
        <Panel flush>
          <ul role="list" className="divide-y divide-line">
            <ListRow leading={<RowIcon><Package /></RowIcon>} title="Your orders" subtitle={summary} onClick={() => setOpen(true)} />
          </ul>
        </Panel>
        <Dialog open={open} onClose={() => setOpen(false)} title="Your orders">
          {orders.length === 0 ? (
            <p className="py-3 text-muted">No hardware orders yet for this location.</p>
          ) : (
            <ul role="list" className="divide-y divide-line">
              {orders.map((order) => (
                <li key={order.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <OrderName order={order} />
                    <p className="text-[13px]/[19px] text-muted">Qty {order.quantity} · {formatInr(order.amountInr)}</p>
                    <p className="text-[13px]/[19px] text-muted">{formatShortDate(order.createdAt)} · {order.phoneNumber}</p>
                    <PendingNote order={order} />
                  </div>
                  <OrderStatus order={order} />
                </li>
              ))}
            </ul>
          )}
        </Dialog>
      </>
    );
  }

  if (orders.length === 0) {
    return (
      <section className="flex flex-col gap-1 rounded-xl border border-line bg-white p-5">
        <h2 className="text-base/[23px] font-semibold">Your orders</h2>
        <p className="text-muted">No hardware orders yet for this location.</p>
      </section>
    );
  }

  return (
    <Panel flush title="Your orders">
      <div className="overflow-x-auto">
        <table aria-label="Your orders" className="w-full text-left text-body tabular-nums [&_td]:border-t [&_td]:border-line [&_th]:border-b [&_th]:border-line [&_tbody_tr:first-child_td]:border-t-0 [&_td]:px-5 [&_td]:py-3 [&_th]:bg-(--color-table-header) [&_th]:px-5 [&_th]:py-2.5 [&_th]:text-xs/[18px] [&_th]:font-medium [&_th]:whitespace-nowrap [&_th]:text-muted">
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Placed on</th>
              <th scope="col">Contact phone</th>
              <th scope="col" className="text-right">Quantity</th>
              <th scope="col" className="text-right">Amount</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td><OrderName order={order} /></td>
                <td className="whitespace-nowrap" title={new Date(order.createdAt).toLocaleString('en-IN')}>{formatShortDate(order.createdAt)}</td>
                <td className="whitespace-nowrap">{order.phoneNumber}</td>
                <td className="text-right">{order.quantity}</td>
                <td className="text-right"><span className="font-semibold text-ink">{formatInr(order.amountInr)}</span></td>
                <td><OrderStatus order={order} /><PendingNote order={order} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
