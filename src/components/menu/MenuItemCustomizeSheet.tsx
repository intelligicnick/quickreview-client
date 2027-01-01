import { useMemo, useState } from 'react';
import { cn } from '../../lib/cn';
import { cartLineKey } from '../../lib/menu-guest-cart';
import { resolveCartStorageKey, setCartQty, type CartContext } from './MenuAddToCart';
import { formatInr, type MenuItemExtra, type PriceVariant, type PricedMenuItem } from '../../lib/menu-pricing';
import { MenuSheet, type MenuPlacement } from './MenuSheet';

type PickableLine = {
  variantId: string | null;
  variantLabel: string | null;
  basePriceInr: number;
};

type Props = {
  cart: CartContext;
  itemId: string;
  name: string;
  item: PricedMenuItem & { extras?: MenuItemExtra[] };
  variants: PriceVariant[];
  pickableLines: PickableLine[];
  placement?: MenuPlacement;
  onClose: () => void;
};

export function MenuItemCustomizeSheet({ cart, itemId, name, item, variants, pickableLines, placement, onClose }: Props) {
  const extras = item.extras ?? [];
  const needsVariant = pickableLines.length > 1;
  const [variantId, setVariantId] = useState<string | null>(pickableLines[0]?.variantId ?? null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const variantRow = pickableLines.find((row) => row.variantId === variantId) ?? pickableLines[0];
  const unitPrice = useMemo(() => {
    if (!variantRow) return 0;
    const extraTotal = extras.filter((row) => selected.has(row.id)).reduce((sum, row) => sum + row.priceInr, 0);
    return variantRow.basePriceInr + extraTotal;
  }, [extras, selected, variantRow]);

  function toggleExtra(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function addToCart() {
    if (!variantRow || unitPrice <= 0) return;
    const extraIds = [...selected].sort();
    const selectedExtras = extras.filter((row) => selected.has(row.id)).map((row) => ({
      id: row.id, name: row.name, priceInr: row.priceInr,
    }));
    const key = cartLineKey(itemId, variantRow.variantId, extraIds);
    const cartKey = resolveCartStorageKey(cart);
    setCartQty(cartKey, {
      key,
      itemId,
      variantId: variantRow.variantId,
      variantLabel: variantRow.variantLabel,
      name,
      priceInr: unitPrice,
      selectedExtras,
    }, 1);
    cart.onChange();
    onClose();
  }

  return (
    <MenuSheet title={name} placement={placement} onClose={onClose}
      footer={
        <button type="button" disabled={unitPrice <= 0} onClick={addToCart}
          className="min-h-11 w-full cursor-pointer rounded-lg bg-brand font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
          Add to order · {formatInr(unitPrice)}
        </button>
      }>
      <div className="flex flex-col gap-4 px-4 py-2">
        {needsVariant && (
          <div>
            <p className="text-[13px]/[18px] font-medium text-body">Size</p>
            <ul className="mt-2 flex flex-col gap-2">
              {pickableLines.map((row) => (
                <li key={row.variantId ?? 'default'}>
                  <label className={cn('flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5',
                    variantId === row.variantId ? 'border-brand bg-blue-50/60' : 'border-line')}>
                    <input type="radio" name="variant" className="size-4" checked={variantId === row.variantId}
                      onChange={() => setVariantId(row.variantId)} />
                    <span className="flex-1 font-medium">{row.variantLabel ?? 'Regular'}</span>
                    <span className="tabular-nums text-muted">{formatInr(row.basePriceInr)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
        {extras.length > 0 && (
          <div>
            <p className="text-[13px]/[18px] font-medium text-body">Customize</p>
            <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
              {extras.map((row) => (
                <li key={row.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
                    <input type="checkbox" className="size-4 rounded" checked={selected.has(row.id)}
                      onChange={() => toggleExtra(row.id)} />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{row.name}</span>
                    <span className="shrink-0 tabular-nums text-muted">
                      {row.priceInr > 0 ? `+${formatInr(row.priceInr)}` : 'Free'}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!needsVariant && variants.length <= 1 && variantRow && (
          <p className="text-sm text-muted tabular-nums">Base price {formatInr(variantRow.basePriceInr)}</p>
        )}
      </div>
    </MenuSheet>
  );
}