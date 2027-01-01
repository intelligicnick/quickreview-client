import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, ChevronRight, Phone, ReceiptText, RefreshCw, Share2, ShoppingCart, User } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { crmPath } from '../../lib/crm/paths';
import { formatInr } from '../../lib/menu-pricing';
import {
  MENU_ORDER_NEXT_STATUS, MENU_ORDER_STATUS_LABEL, createCrmSaleFromMenuOrder, fetchMenuOrders, updateMenuOrderStatus,
  type MenuFulfillmentType, type MenuOrder, type MenuOrderStatus,
} from '../../lib/menu-orders';
import type { Hub } from '../../pages/QuickMenuPage';
import { Alert, Button, ConfirmDialog, EmptyState, ErrorState, IconButton, LoadingState, Segmented, StatusPill, useIsMobile } from '../ui';
import type { StatusPillVariant } from '../ui/StatusPill';
import { MenuGuestPreview } from '../menu/MenuGuestPreview';
import { TakingOrders } from './CatalogAvailability';
import { CatalogDialog } from './CatalogDialog';
import { saveCartEnabled } from './QuickCommerceCartSettings';
import { table, bodyCells, card, errorText, headCells, labelText, rowIcon, SearchInput, useMutation } from './catalog-ui';

type Props = {
  hub: Hub;
  refresh: (message?: string) => Promise<void>;
  onNavigate: (tab: string) => void;
};

const tone: Record<MenuOrderStatus, StatusPillVariant> = { new: 'offer', accepted: 'pending', ready: 'active', completed: 'neutral', cancelled: 'expired' };
const advanceLabel: Partial<Record<MenuOrderStatus, string>> = { new: 'Accept', accepted: 'Mark ready', ready: 'Complete' };
const statuses = Object.keys(MENU_ORDER_STATUS_LABEL) as MenuOrderStatus[];
type Filter = 'open' | MenuOrderStatus;

const reference = (order: MenuOrder) => (order.orderNumber ? `Order ${order.orderNumber}` : `Order #${order.id.slice(-6).toUpperCase()}`);

function fulfillmentSummary(order: MenuOrder) {
  const type = order.fulfillmentType as MenuFulfillmentType | null | undefined;
  if (type === 'dine_in') return order.tableLabel ? `Dine in · Table ${order.tableLabel}` : 'Dine in';
  if (type === 'takeaway') return 'Takeaway';
  if (type === 'delivery') return order.deliveryAddress ? `Delivery · ${order.deliveryAddress}` : 'Delivery';
  return '';
}
function formatOrderExtras(line: MenuOrder['lines'][number]) {
  if (!line.extras?.length) return '';
  return line.extras.map((row) => (row.priceInr > 0 ? `${row.name} +${formatInr(row.priceInr)}` : row.name)).join(', ');
}
const lineName = (line: MenuOrder['lines'][number]) => {
  const bits = [line.variantLabel, formatOrderExtras(line)].filter(Boolean).join(', ');
  return `${line.qty > 1 ? `${line.qty} ` : ''}${line.name}${bits ? ` (${bits})` : ''}`;
};
const summary = (order: MenuOrder) => order.lines.map(lineName).join(', ');
const matches = (order: MenuOrder, filter: Filter) => (filter === 'open' ? Boolean(MENU_ORDER_NEXT_STATUS[order.status]) : order.status === filter);
const Pill = ({ status }: { status: MenuOrderStatus }) => <StatusPill variant={tone[status]} dot={false} label={MENU_ORDER_STATUS_LABEL[status]} />;

function formatWhen(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
function ago(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (Number.isNaN(minutes)) return iso;
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`;
  return formatWhen(iso);
}

type Action = 'advance' | 'cancel' | 'crm';

export function QuickCommerceOrdersPanel({ hub, refresh, onNavigate }: Props) {
  const mobile = useIsMobile();
  const { locationId } = hub;
  const [orders, setOrders] = useState<MenuOrder[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<Filter>('open');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<{ id: string; action: Action } | null>(null);
  const [failed, setFailed] = useState<{ order: MenuOrder; action: Action; message: string } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [takeOrder, setTakeOrder] = useState(false);
  const pause = useMutation();
  const pending = useRef(false);
  const latest = useRef({ count: hub.counts.newOrders, refresh });
  latest.current = { count: hub.counts.newOrders, refresh };
  const place = hub.copy.productName.toLowerCase();

  useEffect(() => {
    if (orders && orders.filter((order) => order.status === 'new').length !== latest.current.count) void latest.current.refresh();
  }, [orders]);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => void fetchMenuOrders(locationId)
      .then((rows) => { if (current) setOrders(rows); })
      .catch((err) => {
        if (!current) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) setOrders(null);
        setError(errorText(err, 'Could not load orders.'));
      })
      .finally(() => { if (current) setLoading(false); }), 0);
    return () => { current = false; clearTimeout(timer); };
  }, [locationId, attempt]);

  function reload() {
    if (loading || busy) return;
    setLoading(true);
    setError('');
    setAttempt((n) => n + 1);
  }

  async function run(order: MenuOrder, action: Action) {
    const next = MENU_ORDER_NEXT_STATUS[order.status];
    if (pending.current || loading || (action === 'crm' ? order.crmSaleId : !next)) return;
    pending.current = true;
    setBusy({ id: order.id, action });
    setFailed(null);
    try {
      const updated = action === 'crm'
        ? { ...order, crmSaleId: (await createCrmSaleFromMenuOrder(order.locationId, order.id)).saleId }
        : await updateMenuOrderStatus(order.locationId, order.id, action === 'cancel' ? 'cancelled' : next!);
      setOrders((rows) => rows?.map((row) => (row.id === updated.id ? updated : row)) ?? null);
      setCancelling(false);
    } catch (err) {
      setFailed({ order, action, message: errorText(err, action === 'crm' ? 'Could not create the CRM sale.' : 'Could not update this order.') });
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  const locked = loading || Boolean(busy);
  const doing = (order: MenuOrder, action: Action) => busy?.id === order.id && busy.action === action;
  const openOrder = (order: MenuOrder) => { setFailed(null); setOpenId(order.id); };
  const failure = failed && (
    <Alert variant="error">
      <div className="flex flex-wrap items-center justify-between gap-2">{failed.message}
        {!cancelling && <Button size="sm" variant="secondary" disabled={locked} onClick={() => void run(failed.order, failed.action)}>Try again</Button>}</div>
    </Alert>
  );

  const all = orders ?? [];
  const q = search.trim().toLowerCase();
  const visible = all.filter((order) => matches(order, filter)
    && (!q || `${reference(order)} ${summary(order)} ${order.guestMobile ?? ''} ${order.note ?? ''}`.toLowerCase().includes(q)));
  const primaryId = visible.find((order) => order.status === 'new')?.id;
  const options = (['open', ...statuses] as Filter[]).map((id) => ({
    id, label: `${id === 'open' ? 'Open' : MENU_ORDER_STATUS_LABEL[id]} ${all.filter((order) => matches(order, id)).length}`,
  }));
  const advance = (order: MenuOrder, className?: string) => advanceLabel[order.status] && (
    <Button variant={order.id === primaryId ? 'primary' : 'secondary'} size="sm" className={cn('whitespace-nowrap', className)}
      disabled={locked} loading={doing(order, 'advance')} onClick={() => void run(order, 'advance')}>{advanceLabel[order.status]}</Button>
  );
  const reloadButton = (
    <IconButton aria-label="Refresh orders" disabled={locked} onClick={reload}><RefreshCw aria-hidden className={loading ? 'motion-safe:animate-spin' : ''} /></IconButton>
  );
  const none = !visible.length && (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      <p role="status" className="font-semibold">{q ? 'No orders match your search' : filter === 'open' ? 'No open orders' : `No ${MENU_ORDER_STATUS_LABEL[filter].toLowerCase()} orders`}</p>
      {q ? <Button variant="secondary" onClick={() => setSearch('')}>Clear search</Button>
        : filter === 'open' && <p className="text-muted">New orders appear here as guests place them.</p>}
    </div>
  );
  const detail = all.find((order) => order.id === openId);
  const takeOrderCategories = useMemo(
    () => hub.categories
      .map((category) => ({
        id: category.id,
        name: category.name,
        priceVariants: category.priceVariants,
        items: category.items.filter((item) => item.isAvailable && !item.isCombo),
      }))
      .filter((category) => category.items.length > 0),
    [hub.categories],
  );

  return (
    <>
      <TakingOrders hub={hub} checked disabled={pause.busy} onChange={() => { pause.setError(''); setPausing(true); }}
        action={<>
          <Button variant="secondary" onClick={() => setTakeOrder(true)}>Take order</Button>
          <Button variant="link" onClick={() => onNavigate('unavailable')}>Availability</Button>
        </>} />
      {error && orders && <Alert variant="error">{error}</Alert>}
      {!detail && failure}
      {!orders ? (
        <div className={card}>{error ? <ErrorState title="Orders didn’t load" description={error} onRetry={reload} /> : <LoadingState label="Loading orders" />}</div>
      ) : !all.length ? (
        <div className="[&>div]:py-16 md:[&>div]:py-14">
          <EmptyState icon={<ShoppingCart />} title="No orders yet" description={`Share your ${place}. Orders appear here as guests place them.`}
            action={mobile ? <Button onClick={() => onNavigate('qr')}><Share2 aria-hidden />Share {place}</Button>
              : <Button variant="secondary" loading={loading} onClick={reload}>{!loading && <RefreshCw aria-hidden />}Refresh</Button>} />
        </div>
      ) : mobile ? <>
        <div className="-ml-4 flex items-center gap-1">
          <Segmented variant="chips" aria-label="Filter by order status" className="flex-1 pl-4" value={filter} onChange={setFilter} options={options} />
          {reloadButton}
        </div>
        {all.length > 8 && <SearchInput compact label="Search orders" value={search} onChange={(e) => setSearch(e.target.value)} />}
        {none ? <div className={card}>{none}</div> : (
          <ul aria-label="Orders" aria-busy={loading} className="flex flex-col gap-3">
            {visible.map((order) => (
              <li key={order.id} className={cn(card, 'flex flex-col gap-3 p-3.5')}>
                <button type="button" onClick={() => openOrder(order)} className="flex flex-col gap-2 text-left">
                  <span className="flex w-full items-start gap-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{reference(order)}{order.guestMobile && `, ${order.guestMobile}`}</span>
                      <time dateTime={order.createdAt} className="block text-[13px]/[18px] text-muted">{ago(order.createdAt)}</time>
                    </span>
                    <Pill status={order.status} />
                  </span>
                  <span className="flex w-full items-baseline gap-3 text-sm">
                    <span className="line-clamp-2 min-w-0 flex-1 text-body">{summary(order)}</span>
                    <strong className="text-base font-semibold tabular-nums">{formatInr(order.totalInr)}</strong>
                  </span>
                </button>
                {advance(order, 'w-full')}
              </li>
            ))}
          </ul>
        )}
      </> : (
        <section className={cn(card, 'overflow-hidden')} aria-label="Orders">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3.5">
            <Segmented aria-label="Filter by order status" value={filter} onChange={setFilter} options={options} className="[&>button]:px-2" />
            <div className="flex min-w-36 flex-1 gap-2">
              <SearchInput compact className="flex-1" label="Search orders" value={search} onChange={(e) => setSearch(e.target.value)} />
              {reloadButton}
            </div>
          </div>
          {none || (
            <div className="overflow-x-auto">
              <table aria-label="Orders" aria-busy={loading} className={table}>
                <thead className={headCells}><tr>
                  <th scope="col">Order</th><th scope="col">Items</th><th scope="col">Placed</th><th scope="col">Status</th>
                  <th scope="col" className="text-right">Total</th><th scope="col" className="text-right">Actions</th>
                </tr></thead>
                <tbody className={cn(bodyCells, '[&_td]:py-3!')}>
                  {visible.map((order) => (
                    <tr key={order.id}>
                      <td className="whitespace-nowrap">
                        <button type="button" onClick={() => openOrder(order)} className="block font-semibold text-brand hover:underline">{reference(order)}</button>
                        {order.guestMobile && <span className="text-[13px]/[18px] text-muted">{order.guestMobile}</span>}
                      </td>
                      <td><span className="line-clamp-2">{summary(order)}</span></td>
                      <td><time dateTime={order.createdAt} title={formatWhen(order.createdAt)}>{ago(order.createdAt)}</time></td>
                      <td><Pill status={order.status} /></td>
                      <td className="text-right"><strong>{formatInr(order.totalInr)}</strong></td>
                      <td><div className="flex items-center justify-end gap-1.5">
                        {advance(order)}
                        <IconButton className={rowIcon} aria-label={`Open ${reference(order)}`} onClick={() => openOrder(order)}><ChevronRight aria-hidden /></IconButton>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {detail && (
        <CatalogDialog title={reference(detail)} description={formatWhen(detail.createdAt)} busy={Boolean(busy)}
          onClose={() => { setOpenId(null); setFailed(null); }}
          footer={advanceLabel[detail.status] && <>
            <Button variant="danger" disabled={locked} onClick={() => { setFailed(null); setCancelling(true); }}>Cancel order</Button>
            <Button disabled={locked} loading={doing(detail, 'advance')} onClick={() => void run(detail, 'advance')}>
              {!doing(detail, 'advance') && <Check aria-hidden />}{detail.status === 'new' ? 'Accept order' : advanceLabel[detail.status]}
            </Button>
          </>}>
          <div className="flex flex-col gap-4 md:gap-5">
            <div className="flex items-center gap-3 text-muted" aria-live="polite"><Pill status={detail.status} />Placed {ago(detail.createdAt).replace('Just', 'just')}</div>
            {!cancelling && failure}
            {(detail.guestName || detail.guestMobile) && (
              <div className={cn(card, 'flex items-center gap-3 px-4 py-3')}>
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-50 text-brand-dark"><User size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{detail.guestName || 'Guest'}</p>
                  {detail.guestMobile && <p className="text-[13px]/[19px] text-muted">{detail.guestMobile}</p>}
                </div>
                {detail.guestMobile && (
                  <a href={`tel:${detail.guestMobile.replace(/[^\d+]/g, '')}`} aria-label={`Call ${detail.guestMobile}`} title="Call guest"
                    className="grid size-11 place-items-center rounded-lg text-brand hover:bg-blue-50 md:size-9"><Phone size={18} aria-hidden /></a>
                )}
              </div>
            )}
            <div className={cn(card, 'divide-y divide-line tabular-nums')}>
              <ul className="divide-y divide-line">
                {detail.lines.map((line, index) => (
                  <li key={`${line.itemId}:${index}`} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <p className="font-semibold">{line.name}</p>
                      {line.comboDetail && <p className="text-[13px]/[19px] text-muted">{line.comboDetail}</p>}
                      <p className="text-[13px]/[19px] text-muted">
                        {[line.variantLabel, formatOrderExtras(line)].filter(Boolean).join(', ')}
                        {(line.variantLabel || line.extras?.length) ? ' · ' : ''}{line.qty} × {formatInr(line.priceInr)}
                      </p>
                    </div>
                    <span className="font-semibold">{formatInr(line.priceInr * line.qty)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between px-4 py-3.5 text-base font-semibold"><span>Total</span><span className="text-xl">{formatInr(detail.totalInr)}</span></div>
            </div>
            {fulfillmentSummary(detail) && (
              <div><p className={labelText}>Fulfillment</p><p className="mt-1 [overflow-wrap:anywhere]">{fulfillmentSummary(detail)}</p></div>
            )}
            {detail.note && <div><p className={labelText}>Note from guest</p><p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{detail.note}</p></div>}
            <div className="flex flex-col items-start gap-2 border-t border-line pt-4">
              {detail.crmSaleId ? <Link to={crmPath('sales')} className="ui-btn">Open sale in CRM <ArrowUpRight size={16} aria-hidden /></Link> : <>
                <Button variant="secondary" disabled={locked} loading={doing(detail, 'crm')} onClick={() => void run(detail, 'crm')}>
                  {!doing(detail, 'crm') && <ReceiptText aria-hidden />}{doing(detail, 'crm') ? 'Creating…' : 'Create sale in CRM'}
                </Button>
                <p className="text-xs/[17px] text-muted">Sync your catalogue in CRM before creating a sale to match menu prices.</p>
              </>}
            </div>
          </div>
          <ConfirmDialog open={cancelling} title={`Cancel order #${detail.id.slice(-6).toUpperCase()}?`} confirmLabel="Cancel order" cancelLabel="Keep order"
            busy={Boolean(busy)} onConfirm={() => void run(detail, 'cancel')} onClose={() => { setCancelling(false); setFailed(null); }}>
            This will cancel the {formatInr(detail.totalInr)} order placed on {formatWhen(detail.createdAt)}. This cannot be undone.
            {failure && <div className="mt-3">{failure}</div>}
          </ConfirmDialog>
        </CatalogDialog>
      )}
      {takeOrder && (
        <CatalogDialog title="Take order" description="Same menu as guests — add items and place a walk-in order." busy={false}
          onClose={() => setTakeOrder(false)}>
          <div className="mx-auto max-w-sm overflow-hidden rounded-xl border border-line bg-paper">
            <MenuGuestPreview compact locationName={hub.locationName} copy={hub.copy} slug={hub.slug}
              categories={takeOrderCategories} priceVariantScope={hub.priceVariantScope} menuCartEnabled
              cartStorageVariant="merchant" catalogGuestLayout={hub.catalogGuestLayout ?? 'list'}
              merchantTakeOrder={{ locationId, counterSale: true, onPlaced: () => { setTakeOrder(false); reload(); void refresh('Order placed'); } }} />
          </div>
        </CatalogDialog>
      )}
      <ConfirmDialog open={pausing} danger={false} title="Stop taking orders?" confirmLabel="Stop taking orders" busy={pause.busy}
        onClose={() => setPausing(false)}
        onConfirm={() => void pause.run(async () => {
          await saveCartEnabled(locationId, false);
          onNavigate('unavailable');
          await refresh('Ordering turned off');
        })}>
        Guests can still see your {place}. The Orders tab is hidden until you turn ordering back on under Availability.
        {pause.error && <Alert variant="error" className="mt-3">{pause.error}</Alert>}
      </ConfirmDialog>
    </>
  );
}
