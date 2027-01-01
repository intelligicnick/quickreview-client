import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CircleCheck, Gift, Minus, Phone, Plus } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { normalizeMobile } from '../../lib/normalize-mobile';
import { cartTotalInr, formatCartLineDetail, loadMenuCart, menuCartStorageKey, saveMenuCart, type MenuCartLine } from '../../lib/menu-guest-cart';
import { formatInr } from '../../lib/menu-pricing';
import { submitMerchantMenuOrder, submitPublicMenuOrder, type MenuFulfillmentType, type MenuOrder, type MenuOrderLine } from '../../lib/menu-orders';
import { rewardLabel } from '../../lib/revisit-merchant';
import type { RevisitCheckInResult } from '../../lib/revisit-check-in';
import { readGuestSessionKey, writeGuestSessionKey } from '../../lib/restaurant/guest-table-session';
import { MenuSheet, type MenuPlacement } from './MenuSheet';
import { Segmented } from '../ui/Segmented';

type Props = {
  slug: string;
  storageKey?: string;
  merchantPlace?: { locationId: string; onPlaced?: () => void; counterSale?: boolean };
  /** Guest checkout UI; Place order stays local and does not hit the shop. */
  previewCheckout?: boolean;
  tableToken?: string | null;
  tableLabel?: string;
  guestMobile?: string | null;
  guestName?: string | null;
  locationName?: string;
  phone?: string | null;
  revisitData?: RevisitCheckInResult | null;
  revision: number;
  onCartChange?: () => void;
  onCloseCart?: () => void;
  placement?: MenuPlacement;
  raised?: boolean;
};

const input = 'mt-1.5 block w-full rounded-lg border border-(--color-control-border) bg-white px-3 py-2 text-base text-ink placeholder:text-muted md:text-sm';
const labelCls = 'block text-[13px]/[18px] font-medium text-body';
const primary = 'flex min-h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-dark disabled:opacity-60';
const step = 'grid size-11 cursor-pointer place-items-center rounded-lg border border-(--color-control-border) text-body hover:bg-paper disabled:opacity-50';

const GUEST_FULFILLMENT_OPTIONS: { id: MenuFulfillmentType; label: string; disabled?: boolean }[] = [
  { id: 'dine_in', label: 'Dine in' },
  { id: 'takeaway', label: 'Takeaway' },
  { id: 'delivery', label: 'Delivery', disabled: true },
];

function mapOrderLines(rows: MenuOrderLine[]): MenuCartLine[] {
  return rows.map((line) => ({
    key: `${line.itemId}:${line.variantId ?? ''}`,
    itemId: line.itemId,
    variantId: line.variantId,
    variantLabel: line.variantLabel,
    name: line.name,
    priceInr: line.priceInr,
    qty: line.qty,
    selectedExtras: line.extras,
  }));
}

function fulfillmentLine(type: MenuFulfillmentType | null | undefined, table?: string, address?: string | null) {
  if (type === 'dine_in') return table ? `Dine in, table ${table}` : 'Dine in';
  if (type === 'takeaway') return 'Takeaway';
  if (type === 'delivery') return address ? `Delivery, ${address}` : 'Delivery';
  return '';
}

export function MenuGuestCartBar({
  slug, storageKey, merchantPlace, previewCheckout, tableToken, tableLabel, guestMobile, guestName: savedName, locationName = '',
  phone, revisitData, revision, onCartChange, placement = 'viewport', raised,
}: Props) {
  const cartKey = storageKey ?? menuCartStorageKey(slug);
  const [lines, setLines] = useState<MenuCartLine[]>(() => loadMenuCart(cartKey));
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [mobile, setMobile] = useState('');
  const [guestName, setGuestName] = useState('');
  const [fulfillment, setFulfillment] = useState<MenuFulfillmentType>(tableToken ? 'dine_in' : 'dine_in');
  const [tableNum, setTableNum] = useState(tableLabel ?? '');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const attempt = useRef<{ payload: string; key: string; guestSessionKey?: string } | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<MenuOrder | null>(null);

  useEffect(() => { setLines(loadMenuCart(cartKey)); }, [cartKey, revision]);
  useEffect(() => { if (guestMobile?.trim()) setMobile(guestMobile.trim()); }, [guestMobile]);
  useEffect(() => { if (savedName?.trim()) setGuestName(savedName.trim()); }, [savedName]);
  useEffect(() => { if (tableLabel) setTableNum(tableLabel); }, [tableLabel]);

  const reward = revisitData?.entitledRewards?.find((r) => r.rewardCode);

  function persist(next: MenuCartLine[]) {
    setLines(next);
    saveMenuCart(cartKey, next);
    onCartChange?.();
  }

  function adjustQty(key: string, delta: number) {
    persist(lines.map((line) => (line.key === key ? { ...line, qty: line.qty + delta } : line)).filter((line) => line.qty > 0));
  }

  async function placeOrder() {
    if (placing || lines.length === 0) return;
    const guestCheckout = !merchantPlace || previewCheckout;
    const mob = mobile.trim() || guestMobile?.trim() || '';
    if (guestCheckout && !mob) {
      setPlaceError('Add your mobile number so the shop can reach you.');
      return;
    }
    if (guestCheckout) {
      const normalized = normalizeMobile(mob);
      if (!normalized.ok) {
        setPlaceError(normalized.message);
        return;
      }
    }
    if (guestCheckout && fulfillment === 'delivery' && !deliveryAddress.trim()) {
      setPlaceError('Add your delivery address.');
      return;
    }
    setPlacing(true);
    setPlaceError(null);
    try {
      const token = tableToken?.trim();
      const payload = JSON.stringify([slug, token, lines, note, mobile, guestName, fulfillment, tableNum, deliveryAddress]);
      if (attempt.current?.payload !== payload) {
        attempt.current = {
          payload,
          key: crypto.randomUUID(),
          guestSessionKey: token ? readGuestSessionKey(slug, token) || crypto.randomUUID() : undefined,
        };
      }
      if (previewCheckout) {
        const type = fulfillment;
        const now = new Date().toISOString();
        setPlaced({
          id: 'preview', locationId: '', status: 'new', guestMobile: mob, guestName: guestName.trim() || null,
          note: note.trim() || null, totalInr: cartTotalInr(lines),
          lines: lines.map((line) => ({
            itemId: line.itemId, variantId: line.variantId, variantLabel: line.variantLabel,
            name: line.name, priceInr: line.priceInr, qty: line.qty, extras: line.selectedExtras,
          })),
          crmQuotationId: null, crmSaleId: null, fulfillmentType: type,
          tableLabel: type === 'dine_in' ? (tableNum.trim() || null) : null,
          deliveryAddress: type === 'delivery' ? deliveryAddress.trim() : null,
          orderNumber: 1, createdAt: now, updatedAt: now,
        });
        attempt.current = null;
        persist([]);
        setNote('');
      } else if (merchantPlace) {
        await submitMerchantMenuOrder(merchantPlace.locationId, {
          lines, note, guestMobile: mob || undefined, guestName: guestName.trim() || undefined, idempotencyKey: attempt.current.key,
        });
        merchantPlace.onPlaced?.();
        persist([]);
        setOpen(false);
        setNote('');
        attempt.current = null;
      } else {
        const type = token ? 'dine_in' as const : fulfillment;
        const result = await submitPublicMenuOrder(slug, {
          lines,
          note,
          guestMobile: mob,
          guestName: guestName.trim() || undefined,
          tableToken: token || undefined,
          guestSessionKey: attempt.current.guestSessionKey,
          idempotencyKey: attempt.current.key,
          fulfillmentType: type,
          tableLabel: type === 'dine_in' ? (tableNum.trim() || tableLabel || undefined) : undefined,
          deliveryAddress: type === 'delivery' ? deliveryAddress.trim() : undefined,
        });
        if (token && result.guestSessionKey) writeGuestSessionKey(slug, token, result.guestSessionKey);
        attempt.current = null;
        persist([]);
        setNote('');
        setPlaced(result);
      }
    } catch (error) {
      setPlaceError(error instanceof ApiError ? error.message : 'Couldn’t confirm your order. Retry with the same cart.');
    } finally {
      setPlacing(false);
    }
  }

  function closeCart() {
    if (placing) return;
    setOpen(false);
    setPlaced(null);
    setPlaceError(null);
  }

  const count = lines.reduce((n, line) => n + line.qty, 0);
  const total = cartTotalInr(lines);
  if (count === 0 && !open) return null;
  const panel = placement === 'panel';
  const isGuest = !merchantPlace || Boolean(previewCheckout);
  const placedLines = placed?.lines ?? [];
  const placedTotal = placed?.totalInr ?? total;
  const tel = phone?.trim() ? phone.replace(/\s/g, '') : null;

  const rewardBanner = reward && (
    <div className="flex gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-[13px]/[19px] text-green-900">
      <Gift size={18} className="mt-0.5 shrink-0 text-green-700" aria-hidden />
      <div>
        <p className="font-semibold">You have {rewardLabel(reward)}</p>
        <p>Show code <span className="font-semibold">{reward.rewardCode}</span> to staff before you pay</p>
      </div>
    </div>
  );

  return (
    <>
      {count > 0 && !open && (
        <div className={panel ? 'absolute inset-x-2.5 bottom-2.5 z-20'
          : cn('fixed left-1/2 z-30 w-[min(100%-2rem,30rem)] -translate-x-1/2', raised ? 'bottom-[calc(88px+var(--mobile-nav-height,0px))]' : 'bottom-[max(16px,env(safe-area-inset-bottom))]')}>
          <button type="button" onClick={() => { setPlaced(null); setPlaceError(null); setOpen(true); }}
            className={cn('flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-brand font-semibold text-white shadow-(--shadow-menu-and-sheet) hover:bg-brand-dark',
              panel ? 'min-h-11 px-3.5 text-[13px]' : 'min-h-12 px-4 text-[15px]')}>
            <span className="truncate tabular-nums">{count} {count === 1 ? 'item' : 'items'}, {formatInr(total)}</span>
            <span className="shrink-0">View order →</span>
          </button>
        </div>
      )}
      {open && (
        <MenuSheet
          title={placed && isGuest ? '' : (merchantPlace ? (merchantPlace.counterSale ? 'Counter sale' : 'Take order') : 'Your order')}
          subtitle={!placed && isGuest ? locationName : undefined}
          onClose={closeCart}
          placement={placement}
          headerStart={placed && isGuest ? undefined : (
            <button type="button" onClick={closeCart} className="mr-2 grid size-10 cursor-pointer place-items-center rounded-full text-ink hover:bg-paper" aria-label="Back">
              <ArrowLeft size={20} aria-hidden />
            </button>
          )}
          footer={placed && isGuest ? (
            <InputFooter onClose={closeCart} />
          ) : placed && merchantPlace ? (
            <button type="button" onClick={closeCart} className={primary}>Done</button>
          ) : (
            <>
              <div className="flex items-center justify-between font-semibold">
                <span>Total</span><span className="text-lg tabular-nums">{formatInr(total)}</span>
              </div>
              {placeError && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{placeError}</p>}
              {lines.length > 0 && <button type="button" disabled={placing} className={cn(primary, 'mt-3')} onClick={() => void placeOrder()}>{placing ? 'Placing order…' : 'Place order'}</button>}
            </>
          )}>
          {placed && isGuest ? (
            <OrderSentView order={placed} lines={placedLines.length ? mapOrderLines(placedLines) : lines} total={placedTotal}
              locationName={locationName} tel={tel} reward={reward} tableLabel={placed.tableLabel ?? tableNum} onClose={closeCart} />
          ) : (
            <div className="px-4 pb-4">
              <ul className="divide-y divide-line">
                {lines.map((line) => (
                  <li key={line.key} className="flex flex-wrap items-start justify-between gap-2 py-3">
                    <div className="min-w-28 flex-1 [overflow-wrap:anywhere]">
                      <p className="font-semibold">{line.name}</p>
                      <p className="text-[13px]/[19px] text-muted">{formatCartLineDetail(line)}</p>
                      <p className="font-semibold tabular-nums">{formatInr(line.priceInr * line.qty)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 rounded-lg border border-line px-1">
                      <button type="button" disabled={placing} onClick={() => adjustQty(line.key, -1)} className={step} aria-label="Decrease"><Minus size={16} aria-hidden /></button>
                      <span className="w-7 text-center font-semibold tabular-nums">{line.qty}</span>
                      <button type="button" disabled={placing} onClick={() => adjustQty(line.key, 1)} className={step} aria-label="Increase"><Plus size={16} aria-hidden /></button>
                    </div>
                  </li>
                ))}
              </ul>
              {isGuest && lines.length > 0 && (
                <button type="button" className="mt-2 text-sm font-semibold text-brand hover:underline" onClick={closeCart}>+ Add more items</button>
              )}
              {lines.length > 0 && (
                <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
                  {merchantPlace ? (
                    <>
                      <label className={labelCls}>Customer name (optional)
                        <input type="text" className={cn(input, 'min-h-11')} value={guestName} disabled={placing} onChange={(e) => setGuestName(e.target.value)} />
                      </label>
                      <label className={labelCls}>Mobile (optional)
                        <input type="tel" className={cn(input, 'min-h-11')} value={mobile} disabled={placing} onChange={(e) => setMobile(e.target.value)} />
                      </label>
                      <label className={labelCls}>Note (optional)
                        <textarea className={cn(input, 'font-normal')} rows={2} value={note} disabled={placing} onChange={(e) => setNote(e.target.value)} />
                      </label>
                    </>
                  ) : (
                    <>
                      {!tableToken && (
                        <>
                          <p className={labelCls}>How would you like it?</p>
                          <Segmented
                            value={fulfillment}
                            onChange={setFulfillment}
                            options={GUEST_FULFILLMENT_OPTIONS}
                          />
                        </>
                      )}
                      {fulfillment === 'dine_in' && (
                        <label className={labelCls}>Table number
                          <input type="text" className={cn(input, 'min-h-11')} value={tableNum} disabled={placing || Boolean(tableLabel)}
                            onChange={(e) => setTableNum(e.target.value)} />
                        </label>
                      )}
                      {fulfillment === 'takeaway' && (
                        <label className={labelCls}>Your name
                          <input type="text" autoComplete="name" className={cn(input, 'min-h-11')} value={guestName} disabled={placing} onChange={(e) => setGuestName(e.target.value)} />
                        </label>
                      )}
                      {fulfillment === 'delivery' && (
                        <>
                          <label className={labelCls}>Your name
                            <input type="text" autoComplete="name" className={cn(input, 'min-h-11')} value={guestName} disabled={placing} onChange={(e) => setGuestName(e.target.value)} />
                          </label>
                          <label className={labelCls}>Delivery address
                            <textarea className={cn(input, 'font-normal')} rows={2} value={deliveryAddress} disabled={placing} placeholder="House or flat, street, landmark"
                              onChange={(e) => setDeliveryAddress(e.target.value)} />
                          </label>
                        </>
                      )}
                      <label className={labelCls}>Mobile number
                        <input type="tel" inputMode="tel" autoComplete="tel" className={cn(input, 'min-h-11')} value={mobile} required disabled={placing} onChange={(e) => setMobile(e.target.value)} />
                        <span className="mt-1 block text-[13px]/[19px] text-muted">So {locationName || 'the shop'} can reach you about this order</span>
                      </label>
                      <label className={labelCls}>Note for the kitchen (optional)
                        <input type="text" className={cn(input, 'min-h-11')} value={note} disabled={placing} placeholder="Such as less spicy, no onion"
                          onChange={(e) => setNote(e.target.value)} />
                      </label>
                      {rewardBanner}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </MenuSheet>
      )}
    </>
  );
}

function OrderSentView({ order, lines, total, locationName, tel, reward, tableLabel, onClose }: {
  order: MenuOrder; lines: MenuCartLine[]; total: number; locationName: string; tel: string | null;
  reward?: { rewardCode: string; name: string; rewardValue: string | null }; tableLabel?: string; onClose: () => void;
}) {
  const meta = fulfillmentLine(order.fulfillmentType ?? undefined, order.tableLabel ?? tableLabel, order.deliveryAddress);
  return (
    <div className="flex flex-col gap-4 px-4 pb-4">
      <span aria-hidden className="grid size-12 place-items-center self-center rounded-lg bg-green-50 text-green-700"><CircleCheck size={24} /></span>
      <div className="text-center">
        <h2 className="text-2xl/8 font-bold text-ink">Order sent</h2>
        <p className="text-muted">{locationName} has your order.</p>
      </div>
      <div className="rounded-xl border border-line divide-y divide-line">
        <div className="flex justify-between px-4 py-3 text-sm">
          <span className="font-semibold">Order {order.orderNumber ?? '—'}</span>
          <span className="text-muted">{meta}</span>
        </div>
        {lines.map((line) => (
          <div key={line.key} className="flex justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold">{line.name}</p>
              <p className="text-[13px]/[19px] text-muted">{[formatCartLineDetail(line), `${line.qty} × ${formatInr(line.priceInr)}`].filter(Boolean).join(', ')}</p>
            </div>
            <span className="shrink-0 font-semibold tabular-nums">{formatInr(line.priceInr * line.qty)}</span>
          </div>
        ))}
        <div className="flex justify-between px-4 py-3 font-semibold">
          <span>Total</span><span className="tabular-nums">{formatInr(total)}</span>
        </div>
      </div>
      {reward && (
        <div className="flex gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-[13px]/[19px]">
          <Gift size={18} className="shrink-0 text-green-700" aria-hidden />
          <div><p className="font-semibold">You have {rewardLabel(reward)}</p>
            <p>Show code <span className="font-semibold">{reward.rewardCode}</span> to staff before you pay</p></div>
        </div>
      )}
      <button type="button" onClick={onClose} className="min-h-12 w-full cursor-pointer rounded-lg border border-line bg-white font-semibold text-ink hover:bg-paper">Back to menu</button>
      {tel && (
        <a href={`tel:${tel}`} className="flex items-center justify-center gap-2 py-2 text-sm font-semibold text-muted hover:text-ink">
          <Phone size={16} aria-hidden />Call {locationName}
        </a>
      )}
    </div>
  );
}

function InputFooter({ onClose }: { onClose: () => void }) {
  return <button type="button" onClick={onClose} className={primary}>Back to menu</button>;
}