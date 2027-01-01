import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  cartLineKey, cartQtyForItem, decrementItemQty, loadMenuCart, menuCartStorageKey, saveMenuCart, type MenuCartLine,
} from '../../lib/menu-guest-cart';
import { type MenuItemExtra, type PriceVariant, type PricedMenuItem } from '../../lib/menu-pricing';
import { MenuItemCustomizeSheet } from './MenuItemCustomizeSheet';
import type { MenuPlacement } from './MenuSheet';

export type CartContext = {
  slug: string;
  storageKey?: string;
  revision: number;
  onChange: () => void;
  compact?: boolean;
  placement?: MenuPlacement;
};

export function resolveCartStorageKey(cart: Pick<CartContext, 'slug' | 'storageKey'>) {
  return cart.storageKey ?? menuCartStorageKey(cart.slug);
}

export function setCartQty(storageKey: string, line: Omit<MenuCartLine, 'qty'>, qty: number) {
  const existing = loadMenuCart(storageKey);
  const at = existing.findIndex((row) => row.key === line.key);
  if (qty <= 0) saveMenuCart(storageKey, existing.filter((row) => row.key !== line.key));
  else if (at >= 0) saveMenuCart(storageKey, existing.map((row, i) => (i === at ? { ...row, qty } : row)));
  else saveMenuCart(storageKey, [...existing, { ...line, qty }]);
}

/** "Add +" button that becomes a quantity stepper. */
export function CartStepper({ name, qty, onChange, onAdd, compact, wide }: {
  name: string; qty: number; onChange: (qty: number) => void; onAdd?: () => void; compact?: boolean; wide?: boolean;
}) {
  const size = compact ? 'h-7 text-xs' : 'h-11 text-sm';
  const shell = cn('inline-flex shrink-0 items-center justify-center rounded-lg border border-brand/35 bg-white font-semibold text-brand', size, wide && 'w-full');
  if (qty <= 0 || onAdd) {
    return (
      <button type="button" aria-label={qty > 0 ? `Add ${name}, ${qty} in order` : `Add ${name}`} onClick={onAdd ?? (() => onChange(1))}
        className={cn(shell, 'cursor-pointer gap-1 hover:bg-blue-50', compact ? 'px-2.5' : 'min-w-20 px-3.5')}>
        {qty > 0 ? `${qty} added` : 'Add'}<Plus size={compact ? 12 : 16} aria-hidden />
      </button>
    );
  }
  const step = cn('grid h-full cursor-pointer place-items-center hover:bg-blue-50 focus-visible:-outline-offset-2!', compact ? 'w-6' : 'w-10');
  return (
    <div role="group" aria-label={`Quantity for ${name}`} className={cn(shell, 'justify-between! overflow-hidden')}>
      <button type="button" className={step} aria-label="Decrease quantity" onClick={() => onChange(qty - 1)}><Minus size={compact ? 12 : 16} aria-hidden /></button>
      <span aria-live="polite" className="min-w-4 text-center tabular-nums">{qty}</span>
      <button type="button" className={step} aria-label="Increase quantity" onClick={() => onChange(qty + 1)}><Plus size={compact ? 12 : 16} aria-hidden /></button>
    </div>
  );
}

type Line = Omit<MenuCartLine, 'qty'>;

export function cartLinesFor(itemId: string, name: string, item: PricedMenuItem, variants: PriceVariant[]): Line[] {
  const priced = variants.flatMap((v) => {
    const row = item.variantPrices?.find((r) => r.variantId === v.id);
    return row ? [{ key: cartLineKey(itemId, v.id), itemId, variantId: v.id, variantLabel: v.name, name, priceInr: row.priceInr }] : [];
  });
  if (priced.length > 1) return priced;
  const price = item.displayPriceInr ?? item.priceInr;
  return price == null ? [] : [{ key: cartLineKey(itemId, null), itemId, variantId: null, variantLabel: null, name, priceInr: price }];
}

export function pickableLinesFor(itemId: string, name: string, item: PricedMenuItem, variants: PriceVariant[]) {
  return cartLinesFor(itemId, name, item, variants).map((line) => ({
    variantId: line.variantId,
    variantLabel: line.variantLabel,
    basePriceInr: line.priceInr,
  }));
}

export function MenuAddToCart({
  cart, lines, itemId, item, variants, itemExtras, inline, wide,
}: {
  cart: CartContext;
  lines: Line[];
  itemId?: string;
  item?: PricedMenuItem;
  variants?: PriceVariant[];
  itemExtras?: MenuItemExtra[];
  inline?: boolean;
  wide?: boolean;
}) {
  const [customize, setCustomize] = useState(false);
  const storageKey = resolveCartStorageKey(cart);
  const stored = loadMenuCart(storageKey);
  const qty = (line: Line) => stored.find((row) => row.key === line.key)?.qty ?? 0;
  const set = (line: Line, next: number) => { setCartQty(storageKey, line, next); cart.onChange(); };
  const first = lines[0];
  const extrasList = itemExtras ?? item?.extras ?? [];
  const hasExtras = extrasList.length > 0;
  const id = itemId ?? first?.itemId;
  const pricedItem = item ?? (first ? { priceInr: first.priceInr, displayPriceInr: first.priceInr } as PricedMenuItem : undefined);
  const pickable = id && pricedItem ? pickableLinesFor(id, first.name, pricedItem, variants ?? []) : [];
  const multiVariant = pickable.length > 1;
  const needsSheet = Boolean(id && pricedItem && (hasExtras || multiVariant));

  if (!first) return null;

  if (needsSheet) {
    const totalQty = cartQtyForItem(storageKey, id!);
    const openCustomize = () => setCustomize(true);
    const changeQty = (next: number) => {
      if (next < totalQty) {
        saveMenuCart(storageKey, decrementItemQty(storageKey, id!));
        cart.onChange();
      } else if (next > totalQty) openCustomize();
    };
    if (inline) {
      return (
        <button type="button" onClick={openCustomize} className="text-sm font-semibold text-brand hover:underline">
          {hasExtras ? 'Customize' : 'Choose size'}
        </button>
      );
    }
    return (
      <>
        <CartStepper name={first.name} qty={totalQty} onChange={changeQty} onAdd={openCustomize} compact={cart.compact} wide={wide} />
        {customize && (
          <MenuItemCustomizeSheet cart={cart} itemId={id!} name={first.name} item={{ ...pricedItem!, extras: extrasList }}
            variants={variants ?? []} pickableLines={pickable} placement={cart.placement} onClose={() => setCustomize(false)} />
        )}
      </>
    );
  }

  if (lines.length === 1) return <CartStepper name={first.name} qty={qty(first)} onChange={(n) => set(first, n)} compact={cart.compact} wide={wide} />;
  return null;
}