import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '../../lib/cn';
import { cartLineKey, loadMenuCart, saveMenuCart, type MenuCartLine } from '../../lib/menu-guest-cart';
import { formatInr, type PriceVariant, type PricedMenuItem } from '../../lib/menu-pricing';
import { MenuSheet, type MenuPlacement } from './MenuSheet';

export type CartContext = { slug: string; revision: number; onChange: () => void; compact?: boolean; placement?: MenuPlacement };

export function setCartQty(slug: string, line: Omit<MenuCartLine, 'qty'>, qty: number) {
  const existing = loadMenuCart(slug);
  const at = existing.findIndex((row) => row.key === line.key);
  if (qty <= 0) saveMenuCart(slug, existing.filter((row) => row.key !== line.key));
  else if (at >= 0) saveMenuCart(slug, existing.map((row, i) => (i === at ? { ...row, qty } : row)));
  else saveMenuCart(slug, [...existing, { ...line, qty }]);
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

export function MenuAddToCart({ cart, lines, inline, wide }: { cart: CartContext; lines: Line[]; inline?: boolean; wide?: boolean }) {
  const [picking, setPicking] = useState(false);
  const stored = loadMenuCart(cart.slug);
  const qty = (line: Line) => stored.find((row) => row.key === line.key)?.qty ?? 0;
  const set = (line: Line, next: number) => { setCartQty(cart.slug, line, next); cart.onChange(); };
  const first = lines[0];
  if (!first) return null;
  if (lines.length === 1) return <CartStepper name={first.name} qty={qty(first)} onChange={(n) => set(first, n)} compact={cart.compact} wide={wide} />;

  const choices = (
    <ul className="divide-y divide-line">
      {lines.map((line) => (
        <li key={line.key} className="flex items-center gap-3 py-2">
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="block font-medium">{line.variantLabel}</span>
            <span className="block text-sm text-muted tabular-nums">{formatInr(line.priceInr)}</span></span>
          <CartStepper name={`${line.name}, ${line.variantLabel}`} qty={qty(line)} onChange={(n) => set(line, n)} compact={cart.compact} />
        </li>
      ))}
    </ul>
  );
  if (inline) return choices;
  return <>
    <CartStepper name={first.name} qty={lines.reduce((n, line) => n + qty(line), 0)} onChange={() => {}} onAdd={() => setPicking(true)} compact={cart.compact} wide={wide} />
    {picking && (
      <MenuSheet title={first.name} placement={cart.placement} onClose={() => setPicking(false)}
        footer={<button type="button" onClick={() => setPicking(false)} className="min-h-11 w-full cursor-pointer rounded-lg bg-brand font-semibold text-white hover:bg-brand-dark">Done</button>}>
        <div className="px-4 py-2"><p className="text-[13px]/[18px] font-medium text-body">Choose a size</p>{choices}</div>
      </MenuSheet>
    )}
  </>;
}
