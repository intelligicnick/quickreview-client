import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  cartLineKey,
  loadMenuCart,
  saveMenuCart,
  type MenuCartLine,
} from '../../lib/menu-guest-cart';
import { formatInr, type PriceVariant, type PricedMenuItem } from '../../lib/menu-pricing';

type Props = {
  slug: string;
  itemId: string;
  name: string;
  item: PricedMenuItem;
  variants: PriceVariant[];
  revision?: number;
  onAdded?: () => void;
  compact?: boolean;
  /** `tile` = price + action on one row (grid cards). */
  layout?: 'stack' | 'tile';
};

export function MenuAddToCart({
  slug,
  itemId,
  name,
  item,
  variants,
  revision = 0,
  onAdded,
  compact = false,
  layout = 'stack',
}: Props) {
  const pricedVariants = useMemo(
    () => variants.filter((v) => item.variantPrices?.some((row) => row.variantId === v.id)),
    [item.variantPrices, variants],
  );
  const needsPick = pricedVariants.length > 1;
  const [variantId, setVariantId] = useState('');
  const [localTick, setLocalTick] = useState(0);

  const picked = useMemo(() => {
    if (!needsPick) {
      const price = item.displayPriceInr ?? item.priceInr;
      if (price == null) return null;
      return { variantId: null as string | null, variantLabel: null as string | null, priceInr: price };
    }
    const row = item.variantPrices?.find((r) => r.variantId === variantId);
    const label = variants.find((v) => v.id === variantId)?.name ?? null;
    if (!row) return null;
    return { variantId, variantLabel: label, priceInr: row.priceInr };
  }, [needsPick, item, variantId, variants]);

  const lineKey = picked ? cartLineKey(itemId, picked.variantId) : null;

  const qty = useMemo(() => {
    if (!lineKey) return 0;
    const line = loadMenuCart(slug).find((row) => row.key === lineKey);
    return line?.qty ?? 0;
  }, [slug, lineKey, revision, localTick]);

  function persist(next: MenuCartLine[]) {
    saveMenuCart(slug, next);
    setLocalTick((n) => n + 1);
    onAdded?.();
  }

  function setQty(nextQty: number) {
    if (!picked || !lineKey) return;
    const existing = loadMenuCart(slug);
    const idx = existing.findIndex((line) => line.key === lineKey);
    if (nextQty <= 0) {
      persist(idx >= 0 ? existing.filter((line) => line.key !== lineKey) : existing);
      return;
    }
    if (idx >= 0) {
      persist(existing.map((line, i) => (i === idx ? { ...line, qty: nextQty } : line)));
      return;
    }
    persist([
      ...existing,
      {
        key: lineKey,
        itemId,
        variantId: picked.variantId,
        variantLabel: picked.variantLabel,
        name,
        priceInr: picked.priceInr,
        qty: nextQty,
      },
    ]);
  }

  function addFirst() {
    setQty(1);
  }

  if (picked == null && !needsPick) return null;

  const pillClass = compact
    ? 'rounded-full px-2 py-0.5 text-[10px] font-semibold leading-tight'
    : 'rounded-full px-2.5 py-1 text-[11px] font-semibold';
  const stepperBtn = compact ? 'h-7 w-7' : 'h-8 w-8';
  const stepperIcon = compact ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const qtyText = compact ? 'text-xs' : 'text-sm';
  const tileStepperBtn = 'h-7 w-7';
  const tileStepperIcon = 'h-3.5 w-3.5';
  const priceClass = compact
    ? 'text-[12px] font-bold tabular-nums text-ink'
    : 'text-sm font-bold tabular-nums text-ink';

  const action =
    qty > 0 ? (
      <div
        className="inline-flex shrink-0 items-center overflow-hidden rounded-lg border-2 border-brand bg-white text-brand"
        role="group"
        aria-label={`Quantity for ${name}`}
      >
        <button
          type="button"
          onClick={() => setQty(qty - 1)}
          className={`inline-flex ${layout === 'tile' ? tileStepperBtn : stepperBtn} items-center justify-center hover:bg-brand/5`}
          aria-label="Decrease quantity"
        >
          <Minus className={layout === 'tile' ? tileStepperIcon : stepperIcon} strokeWidth={2.5} />
        </button>
        <span
          className={`min-w-[1.75rem] px-0.5 text-center ${layout === 'tile' ? 'text-xs' : qtyText} font-bold tabular-nums text-brand`}
        >
          {String(qty).padStart(2, '0')}
        </span>
        <button
          type="button"
          onClick={() => setQty(qty + 1)}
          className={`inline-flex ${layout === 'tile' ? tileStepperBtn : stepperBtn} items-center justify-center bg-brand text-white hover:bg-brand/90`}
          aria-label="Increase quantity"
        >
          <Plus className={layout === 'tile' ? tileStepperIcon : stepperIcon} strokeWidth={2.5} />
        </button>
      </div>
    ) : (
      <button
        type="button"
        disabled={!picked}
        onClick={addFirst}
        className={`shrink-0 rounded-lg border-2 border-brand bg-white font-bold uppercase tracking-wide text-brand transition active:scale-95 disabled:cursor-not-allowed disabled:border-line disabled:text-muted ${
          layout === 'tile'
            ? `px-2.5 py-1 ${compact ? 'text-[10px]' : 'text-[11px]'}`
            : `min-w-[4.5rem] px-3 py-1.5 shadow-sm ${compact ? 'text-[10px]' : 'text-xs'}`
        }`}
      >
        Add
      </button>
    );

  const variantPills = needsPick ? (
    <div
      className={`flex w-full flex-wrap gap-1 ${layout === 'tile' ? 'justify-start' : 'justify-center'}`}
      role="group"
      aria-label={`Size for ${name}`}
    >
      {pricedVariants.map((v) => {
        const row = item.variantPrices?.find((r) => r.variantId === v.id);
        const active = v.id === variantId;
        return (
          <button
            key={v.id}
            type="button"
            onClick={() => setVariantId(v.id)}
            className={`${pillClass} whitespace-nowrap transition ${
              active
                ? 'bg-ink text-white'
                : 'border border-line bg-white text-muted hover:border-brand/40'
            }`}
          >
            {v.name}
            {row ? ` ${formatInr(row.priceInr)}` : ''}
          </button>
        );
      })}
    </div>
  ) : null;

  const priceLabel =
    picked != null ? (
      <span className={priceClass}>{formatInr(picked.priceInr)}</span>
    ) : needsPick ? (
      <span className={`${priceClass} text-muted`}>Select size</span>
    ) : null;

  if (layout === 'tile') {
    return (
      <div className="flex w-full flex-col gap-1.5">
        {variantPills}
        <div className="flex items-center justify-between gap-2">
          {priceLabel ?? <span />}
          {action}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex w-full flex-col items-center justify-between ${compact ? 'min-h-0 gap-1' : 'min-h-[4.25rem] gap-1.5'}`}
    >
      {needsPick ? variantPills : priceLabel}
      <div className="mt-auto flex w-full justify-center">{action}</div>
    </div>
  );
}