import type { PriceVariant } from '../../lib/menu-pricing';

type Props = {
  variants: PriceVariant[];
  singlePrice: string;
  variantPrices: Record<string, string>;
  onSinglePriceChange: (value: string) => void;
  onVariantPriceChange: (variantId: string, value: string) => void;
  compact?: boolean;
};

const inputClass = (compact: boolean) =>
  compact
    ? 'w-[5.25rem] rounded-lg border border-line bg-white px-2 py-1.5 text-xs tabular-nums'
    : 'w-28 rounded-xl border border-line px-3 py-2 text-sm';

export function MenuItemPriceInputs({
  variants,
  singlePrice,
  variantPrices,
  onSinglePriceChange,
  onVariantPriceChange,
  compact = false,
}: Props) {
  const cls = inputClass(compact);

  if (!variants.length) {
    return (
      <input
        placeholder="Price ₹"
        className={compact ? cls : 'w-24 rounded-xl border border-line px-3 py-2 text-sm'}
        value={singlePrice}
        onChange={(e) => onSinglePriceChange(e.target.value)}
      />
    );
  }

  if (variants.length === 1) {
    const id = variants[0]!.id;
    return (
      <input
        placeholder={`${variants[0]!.name} ₹`}
        className={cls}
        value={variantPrices[id] ?? singlePrice}
        onChange={(e) => onVariantPriceChange(id, e.target.value)}
      />
    );
  }

  return (
    <div className={compact ? 'flex flex-wrap items-center gap-1.5' : 'contents'}>
      {variants.map((variant) => (
        <input
          key={variant.id}
          placeholder={`${variant.name} ₹`}
          className={cls}
          value={variantPrices[variant.id] ?? ''}
          onChange={(e) => onVariantPriceChange(variant.id, e.target.value)}
        />
      ))}
    </div>
  );
}
