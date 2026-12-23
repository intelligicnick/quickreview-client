import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { loadMenuCart, saveMenuCart, type MenuCartLine } from '../../lib/menu-guest-cart';
import type { MenuCombo } from '../../lib/menu-combos';
import { formatInr } from '../../lib/menu-pricing';

type Props = {
  slug: string;
  combo: MenuCombo;
  revision?: number;
  onAdded?: () => void;
  compact?: boolean;
  layout?: 'stack' | 'tile';
};

function comboCartKey(comboId: string) {
  return `combo:${comboId}`;
}

function comboDetail(combo: MenuCombo): string {
  return combo.lines
    .map((line) => (line.variantLabel ? `${line.name} (${line.variantLabel})` : line.name))
    .join(' + ');
}

export function MenuComboAddToCart({
  slug,
  combo,
  revision = 0,
  onAdded,
  compact = false,
  layout = 'stack',
}: Props) {
  const lineKey = comboCartKey(combo.id);
  const [localTick, setLocalTick] = useState(0);

  const qty = useMemo(() => {
    const line = loadMenuCart(slug).find((row) => row.key === lineKey);
    return line?.qty ?? 0;
  }, [slug, lineKey, revision, localTick]);

  function persist(next: MenuCartLine[]) {
    saveMenuCart(slug, next);
    setLocalTick((n) => n + 1);
    onAdded?.();
  }

  function setQty(nextQty: number) {
    const existing = loadMenuCart(slug);
    const idx = existing.findIndex((line) => line.key === lineKey);
    if (nextQty <= 0) {
      persist(idx >= 0 ? existing.filter((line) => line.key !== lineKey) : existing);
      return;
    }
    const first = combo.lines[0];
    const row: MenuCartLine = {
      key: lineKey,
      comboId: combo.id,
      comboDetail: comboDetail(combo),
      itemId: first.itemId,
      variantId: null,
      variantLabel: null,
      name: combo.name,
      priceInr: combo.comboPriceInr,
      qty: nextQty,
    };
    if (idx >= 0) {
      persist(existing.map((line, i) => (i === idx ? { ...line, qty: nextQty } : line)));
      return;
    }
    persist([...existing, row]);
  }

  const stepperBtn = compact ? 'h-7 w-7' : 'h-8 w-8';
  const stepperIcon = compact ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const priceClass = compact
    ? 'text-[12px] font-bold tabular-nums text-brand'
    : 'text-sm font-bold tabular-nums text-brand';

  const action =
    qty > 0 ? (
      <div className="inline-flex shrink-0 items-center overflow-hidden rounded-lg border-2 border-brand bg-white text-brand">
        <button
          type="button"
          onClick={() => setQty(qty - 1)}
          className={`inline-flex ${stepperBtn} items-center justify-center hover:bg-brand/5`}
          aria-label="Decrease quantity"
        >
          <Minus className={stepperIcon} strokeWidth={2.5} />
        </button>
        <span className="min-w-[1.75rem] px-0.5 text-center text-xs font-bold tabular-nums">{qty}</span>
        <button
          type="button"
          onClick={() => setQty(qty + 1)}
          className={`inline-flex ${stepperBtn} items-center justify-center bg-brand text-white`}
          aria-label="Increase quantity"
        >
          <Plus className={stepperIcon} strokeWidth={2.5} />
        </button>
      </div>
    ) : (
      <button
        type="button"
        onClick={() => setQty(1)}
        className={`shrink-0 rounded-lg border-2 border-brand bg-white font-bold uppercase tracking-wide text-brand ${
          layout === 'tile' ? 'px-2.5 py-1 text-[10px]' : 'min-w-[4.5rem] px-3 py-1.5 text-xs'
        }`}
      >
        Add
      </button>
    );

  return (
    <div className={layout === 'tile' ? 'flex items-center justify-between gap-2' : 'flex flex-col items-center gap-1.5'}>
      <span className={priceClass}>{formatInr(combo.comboPriceInr)}</span>
      {action}
    </div>
  );
}