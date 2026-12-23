import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import {
  cartTotalInr,
  loadMenuCart,
  saveMenuCart,
  type MenuCartLine,
} from '../../lib/menu-guest-cart';
import { formatInr } from '../../lib/menu-pricing';
import { submitPublicMenuOrder } from '../../lib/menu-orders';

type Props = {
  slug: string;
  locationName: string;
  phone?: string | null;
  guestMobile?: string | null;
  revision: number;
  onCartChange?: () => void;
  /** `viewport` = guest page; `panel` = phone preview (positions inside parent). */
  placement?: 'viewport' | 'panel';
};

export function MenuGuestCartBar({
  slug,
  guestMobile,
  revision,
  onCartChange,
  placement = 'viewport',
}: Props) {
  const [lines, setLines] = useState<MenuCartLine[]>(() => loadMenuCart(slug));
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [mobile, setMobile] = useState('');
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [placeSuccess, setPlaceSuccess] = useState(false);

  useEffect(() => {
    setLines(loadMenuCart(slug));
  }, [slug, revision]);

  useEffect(() => {
    if (guestMobile?.trim()) setMobile(guestMobile.trim());
  }, [guestMobile]);

  function persist(next: MenuCartLine[]) {
    setLines(next);
    saveMenuCart(slug, next);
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
      await submitPublicMenuOrder(slug, {
        lines,
        note,
        guestMobile: mobile.trim() || guestMobile?.trim() || undefined,
      });
      persist([]);
      setNote('');
      setPlaceSuccess(true);
    } catch {
      setPlaceError('Could not place your order. Please try again.');
    } finally {
      setPlacing(false);
    }
  }

  function closeCart() {
    setOpen(false);
    setPlaceSuccess(false);
    setPlaceError(null);
  }

  const count = lines.reduce((n, line) => n + line.qty, 0);
  const total = cartTotalInr(lines);

  if (count === 0 && !open) return null;

  const floatBarClass =
    placement === 'panel'
      ? 'absolute bottom-3 left-3 right-3 z-20'
      : 'fixed bottom-4 left-1/2 z-40 w-[min(100%-2rem,24rem)] -translate-x-1/2';

  const overlayClass = placement === 'panel' ? 'absolute inset-0 z-30' : 'fixed inset-0 z-50';

  return (
    <>
      <div className={floatBarClass}>
        <button
          type="button"
          onClick={() => {
            setPlaceSuccess(false);
            setPlaceError(null);
            setOpen(true);
          }}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white shadow-[0_8px_28px_rgba(15,23,42,0.35)] ring-1 ring-black/10"
        >
          <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate">
            View cart ({count}) · {formatInr(total)}
          </span>
        </button>
      </div>

      {open ? (
        <div
          className={`${overlayClass} flex items-end justify-center bg-ink/40 p-4 sm:items-center`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-cart-title"
        >
          <button type="button" className="absolute inset-0" aria-label="Close cart" onClick={closeCart} />
          <div
            className={`relative flex max-h-[85dvh] w-full flex-col rounded-2xl border border-line bg-white shadow-xl ${
              placement === 'panel' ? 'max-w-none' : 'max-w-lg'
            }`}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 id="menu-cart-title" className="text-lg font-bold text-ink">
                {placeSuccess ? 'Order placed' : 'Your cart'}
              </h2>
              <button
                type="button"
                onClick={closeCart}
                className="rounded-lg p-2 text-muted hover:bg-paper"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {placeSuccess ? (
              <div className="px-4 py-8 text-center">
                <p className="text-lg font-semibold text-ink">Thanks! Your order was sent to the shop.</p>
                <p className="mt-2 text-sm text-muted">
                  They&apos;ll see it in their Orders section and can update you when it&apos;s ready.
                </p>
                <button
                  type="button"
                  onClick={closeCart}
                  className="mt-6 min-h-11 w-full rounded-xl bg-brand text-sm font-semibold text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <ul className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
                  {lines.length === 0 ? (
                    <li className="py-8 text-center text-sm text-muted">Cart is empty.</li>
                  ) : (
                    lines.map((line) => (
                      <li
                        key={line.key}
                        className="flex items-start justify-between gap-3 border-b border-line py-3 last:border-0"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">{line.name}</p>
                          {line.comboDetail ? (
                            <p className="text-xs text-muted">{line.comboDetail}</p>
                          ) : line.variantLabel ? (
                            <p className="text-xs text-muted">{line.variantLabel}</p>
                          ) : null}
                          <p className="mt-0.5 text-sm tabular-nums text-muted">
                            {formatInr(line.priceInr)} each
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => adjustQty(line.key, -1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-6 text-center text-sm font-semibold tabular-nums">{line.qty}</span>
                          <button
                            type="button"
                            onClick={() => adjustQty(line.key, 1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
                <div className="border-t border-line px-4 py-3">
                  {!guestMobile?.trim() ? (
                    <label className="block text-sm">
                      <span className="font-semibold text-ink">Mobile (optional)</span>
                      <input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="So the shop can reach you"
                      />
                    </label>
                  ) : null}
                  <label className={`block text-sm ${guestMobile?.trim() ? '' : 'mt-3'}`}>
                    <span className="font-semibold text-ink">Note for the shop (optional)</span>
                    <textarea
                      className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm"
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Delivery address, timing, etc."
                    />
                  </label>
                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="font-semibold text-muted">Total</span>
                    <span className="text-lg font-bold tabular-nums text-ink">{formatInr(total)}</span>
                  </div>
                  {placeError ? (
                    <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-center text-sm text-red-900">
                      {placeError}
                    </p>
                  ) : null}
                  {lines.length > 0 ? (
                    <button
                      type="button"
                      disabled={placing}
                      className="mt-4 flex min-h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-semibold text-white disabled:opacity-60"
                      onClick={() => void placeOrder()}
                    >
                      {placing ? 'Placing order…' : 'Place order'}
                    </button>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Call after adding to cart so the bar refreshes. */
export function bumpMenuCartRevision(setter: Dispatch<SetStateAction<number>>) {
  setter((n) => n + 1);
}