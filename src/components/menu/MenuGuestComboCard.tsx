import { cn } from '../../lib/cn';
import type { CatalogGuestLayout } from '../../lib/catalog-guest-layout';
import { loadMenuCart, menuCartStorageKey } from '../../lib/menu-guest-cart';
import type { MenuCombo } from '../../lib/menu-combos';
import { formatInr } from '../../lib/menu-pricing';
import { CartStepper, resolveCartStorageKey, setCartQty, type CartContext } from './MenuAddToCart';
import { guestText } from './MenuCatalogItem';
import { MenuComboCombinedImage } from './MenuComboCombinedImage';

export function MenuGuestComboCard({ combo, layout, cart, compact }: { combo: MenuCombo; layout: CatalogGuestLayout; cart?: CartContext; compact?: boolean }) {
  const t = guestText(compact);
  const names = combo.lines.map((line) => (line.variantLabel ? `${line.name} (${line.variantLabel})` : line.name));
  const key = `combo:${combo.id}`;
  const first = combo.lines[0];
  const action = cart && combo.isAvailable && first && (
    <CartStepper name={combo.name} compact={compact} wide={layout === 'tile'}
      qty={loadMenuCart(cart.storageKey ?? menuCartStorageKey(cart.slug)).find((row) => row.key === key)?.qty ?? 0}
      onChange={(qty) => {
        setCartQty(resolveCartStorageKey(cart), { key, comboId: combo.id, comboDetail: names.join(' + '), itemId: first.itemId, variantId: null, variantLabel: null, name: combo.name, priceInr: combo.comboPriceInr }, qty);
        cart.onChange();
      }} />
  );
  const image = <MenuComboCombinedImage lines={combo.lines} comboName={combo.name} />;
  const body = <>
    <h3 className={cn(t.name, 'text-ink [overflow-wrap:anywhere]')}>{combo.name}</h3>
    <p className={cn(t.desc, '[overflow-wrap:anywhere]')}>{names.join(', ')}</p>
    {combo.savingsInr > 0 && <p className={cn(t.desc, 'tabular-nums')}><s>{formatInr(combo.subtotalInr)}</s> · save {formatInr(combo.savingsInr)}</p>}
  </>;

  if (layout === 'tile') {
    return (
      <article className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white">
        <div className={cn('w-full shrink-0', compact ? 'h-20' : 'h-28')}>{image}</div>
        <div className={cn('flex flex-1 flex-col gap-0.5', compact ? 'p-1.5' : 'p-2.5')}>
          {body}
          <p className={cn('mt-auto pt-1', t.price)}>{formatInr(combo.comboPriceInr)}</p>
          {action && <div className="pt-1">{action}</div>}
        </div>
      </article>
    );
  }
  return (
    <article className={t.row}>
      <div className={cn(t.image, 'shrink-0 overflow-hidden')}>{image}</div>
      <div className="min-w-0 flex-1">{body}</div>
      <div className={cn('flex shrink-0 flex-col items-end', compact ? 'gap-1' : 'gap-1.5')}>
        <span className={t.price}>{formatInr(combo.comboPriceInr)}</span>
        {action}
      </div>
    </article>
  );
}
