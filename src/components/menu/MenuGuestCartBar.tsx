import { useEffect, useRef, useState } from 'react';
import { CircleCheck, Minus, Plus } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { cartTotalInr, formatCartLineDetail, loadMenuCart, menuCartStorageKey, saveMenuCart, type MenuCartLine } from '../../lib/menu-guest-cart';
import { formatInr } from '../../lib/menu-pricing';
import { submitMerchantMenuOrder, submitPublicMenuOrder } from '../../lib/menu-orders';
import { readGuestSessionKey, writeGuestSessionKey } from '../../lib/restaurant/guest-table-session';
import { MenuSheet, type MenuPlacement } from './MenuSheet';

type Props = {
  slug: string;
  storageKey?: string;
  /** Merchant walk-in order from the Orders tab (skips guest cart toggle). */
  merchantPlace?: { locationId: string; onPlaced?: () => void; counterSale?: boolean };
  tableToken?: string | null;
  guestMobile?: string | null;
  revision: number;
  onCartChange?: () => void;
  /** `viewport` = guest page; `panel` = phone preview (positions inside parent). */
  placement?: MenuPlacement;
  /** Extra bottom offset when another fixed bar sits below. */
  raised?: boolean;
};

const input = 'mt-1.5 block w-full rounded-lg border border-(--color-control-border) bg-white px-3 py-2 text-base text-ink placeholder:text-muted md:text-sm';
const label = 'block text-[13px]/[18px] font-medium text-body';
const primary = 'flex min-h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-dark disabled:opacity-60';
const step = 'grid size-11 cursor-pointer place-items-center rounded-lg border border-(--color-control-border) text-body hover:bg-paper disabled:opacity-50';

export function MenuGuestCartBar({ slug, storageKey, merchantPlace, tableToken, guestMobile, revision, onCartChange, placement = 'viewport', raised }: Props) {
  const cartKey = storageKey ?? menuCartStorageKey(slug);
  const [lines, setLines] = useState<MenuCartLine[]>(() => loadMenuCart(cartKey));
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [mobile, setMobile] = useState('');
  const [guestName, setGuestName] = useState('');
  const attempt = useRef<{ payload: string; key: string; guestSessionKey?: string } | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [placeSuccess, setPlaceSuccess] = useState(false);

  useEffect(() => {
    setLines(loadMenuCart(cartKey));
  }, [cartKey, revision]);

  useEffect(() => {
    if (guestMobile?.trim()) setMobile(guestMobile.trim());
  }, [guestMobile]);

  function persist(next: MenuCartLine[]) {
    setLines(next);
    saveMenuCart(cartKey, next);
    onCartChange?.();
  }

  function adjustQty(key: string, delta: number) {
    persist(
      lines
        .map((line) => (line.key === key ? { ...line, qty: line.qty + delta } : line))
        .filter((line) => line.qty > 0),
    );
  }

  async function placeOrder() {
    if (placing || lines.length === 0) return;
    setPlacing(true);
    setPlaceError(null);
    setPlaceSuccess(false);
    try {
      const token = tableToken?.trim();
      const payload = JSON.stringify([slug, token, lines, note, mobile, guestName, guestMobile]);
      if (attempt.current?.payload !== payload) {
        attempt.current = {
          payload,
          key: crypto.randomUUID(),
          guestSessionKey: token ? readGuestSessionKey(slug, token) || crypto.randomUUID() : undefined,
        };
      }
      if (merchantPlace) {
        await submitMerchantMenuOrder(merchantPlace.locationId, {
          lines,
          note,
          guestMobile: mobile.trim() || undefined,
          guestName: guestName.trim() || undefined,
          idempotencyKey: attempt.current.key,
        });
        merchantPlace.onPlaced?.();
      } else {
        const result = await submitPublicMenuOrder(slug, {
          lines,
          note,
          guestMobile: mobile.trim() || guestMobile?.trim() || undefined,
          tableToken: token || undefined,
          guestSessionKey: attempt.current.guestSessionKey,
          idempotencyKey: attempt.current.key,
        });
        if (token && result.guestSessionKey) {
          writeGuestSessionKey(slug, token, result.guestSessionKey);
        }
      }
      attempt.current = null;
      persist([]);
      setNote('');
      setGuestName('');
      setMobile('');
      setPlaceSuccess(true);
    } catch (error) {
      setPlaceError(error instanceof ApiError ? error.message : 'Couldn’t confirm your order. Retry with the same cart.');
    } finally {
      setPlacing(false);
    }
  }

  function closeCart() {
    if (placing) return;
    setOpen(false);
    setPlaceSuccess(false);
    setPlaceError(null);
  }

  const count = lines.reduce((n, line) => n + line.qty, 0);
  const total = cartTotalInr(lines);
  if (count === 0 && !open) return null;
  const panel = placement === 'panel';

  return (
    <>
      {count > 0 && (
        <div className={panel ? 'absolute inset-x-2.5 bottom-2.5 z-20'
          : cn('fixed left-1/2 z-30 w-[min(100%-2rem,30rem)] -translate-x-1/2', raised ? 'bottom-[calc(88px+var(--mobile-nav-height,0px))]' : 'bottom-[max(16px,env(safe-area-inset-bottom))]')}>
          <button type="button" onClick={() => { setPlaceSuccess(false); setPlaceError(null); setOpen(true); }}
            className={cn('flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg bg-brand font-semibold text-white shadow-(--shadow-menu-and-sheet) hover:bg-brand-dark',
              panel ? 'min-h-11 px-3.5 text-[13px]' : 'min-h-12 px-4 text-[15px]')}>
            <span className="truncate tabular-nums">{count} {count === 1 ? 'item' : 'items'}, {formatInr(total)}</span>
            <span className="shrink-0">View order</span>
          </button>
        </div>
      )}
      {open && (
        <MenuSheet title={placeSuccess ? 'Order placed' : merchantPlace ? (merchantPlace.counterSale ? 'Counter sale' : 'Take order') : 'Your order'} onClose={closeCart} placement={placement}
          footer={placeSuccess ? <button type="button" onClick={closeCart} className={primary}>Done</button> : <>
            <div className="flex items-center justify-between font-semibold">
              <span>Total</span><span className="text-lg tabular-nums">{formatInr(total)}</span>
            </div>
            {placeError && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{placeError}</p>}
            {lines.length > 0 && <button type="button" disabled={placing} className={cn(primary, 'mt-3')} onClick={() => void placeOrder()}>{placing ? 'Placing order…' : merchantPlace ? 'Place order' : 'Place order'}</button>}
          </>}>
          {placeSuccess ? (
            <div role="status" className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <span aria-hidden className="grid size-11 place-items-center rounded-lg bg-green-50 text-green-700"><CircleCheck size={22} /></span>
              <p className="font-semibold">{merchantPlace ? 'Order added to your list.' : 'Thanks! Your order was sent to the shop.'}</p>
              <p className="text-sm text-muted">{merchantPlace ? 'It appears in Orders like a guest order.' : 'They’ll see it in their Orders section and can update you when it’s ready.'}</p>
            </div>
          ) : (
            <div className="px-4 pb-4">
              <ul className="divide-y divide-line">
                {lines.length === 0 ? <li className="py-8 text-center text-muted">Your order is empty.</li> : lines.map((line) => (
                  <li key={line.key} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-28 flex-1 [overflow-wrap:anywhere]">
                      <p className="font-semibold">{line.name}</p>
                      <p className="text-[13px]/[19px] text-muted tabular-nums">
                        {[formatCartLineDetail(line), `${formatInr(line.priceInr)} each`].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button type="button" disabled={placing} onClick={() => adjustQty(line.key, -1)} className={step} aria-label={`Decrease quantity of ${line.name}`}><Minus size={16} aria-hidden /></button>
                      <span className="w-7 text-center font-semibold tabular-nums">{line.qty}</span>
                      <button type="button" disabled={placing} onClick={() => adjustQty(line.key, 1)} className={step} aria-label={`Increase quantity of ${line.name}`}><Plus size={16} aria-hidden /></button>
                    </div>
                  </li>
                ))}
              </ul>
              {lines.length > 0 && (
                <div className="flex flex-col gap-3 border-t border-line pt-3">
                  {merchantPlace ? (
                    <>
                      <label className={label}>Customer name (optional)
                        <input type="text" autoComplete="name" className={cn(input, 'min-h-11 font-normal')} value={guestName} disabled={placing} maxLength={120}
                          onChange={(e) => setGuestName(e.target.value)} placeholder="Counter sale in CRM if left blank" />
                      </label>
                      <label className={label}>Mobile (optional)
                        <input type="tel" inputMode="tel" autoComplete="tel" className={cn(input, 'min-h-11 font-normal')} value={mobile} disabled={placing} maxLength={32}
                          onChange={(e) => setMobile(e.target.value)} placeholder="For CRM and receipts" />
                      </label>
                      <label className={label}>Note (optional)
                        <textarea className={cn(input, 'font-normal')} rows={2} value={note} disabled={placing} maxLength={2000}
                          onChange={(e) => setNote(e.target.value)} placeholder="Table, packing, etc." />
                      </label>
                    </>
                  ) : (
                    <>
                      {!guestMobile?.trim() && (
                        <label className={label}>Mobile (optional)
                          <input type="tel" inputMode="tel" autoComplete="tel" className={cn(input, 'min-h-11 font-normal')} value={mobile} disabled={placing} maxLength={32}
                            onChange={(e) => setMobile(e.target.value)} placeholder="So the shop can reach you" />
                        </label>
                      )}
                      <label className={label}>Note for the shop (optional)
                        <textarea className={cn(input, 'font-normal')} rows={2} value={note} disabled={placing} maxLength={2000}
                          onChange={(e) => setNote(e.target.value)} placeholder="Delivery address, timing, etc." />
                      </label>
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
