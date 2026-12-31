import type { PriceVariant } from '../../lib/menu-pricing';
import { control, labelText } from './catalog-ui';

type Props = {
  variants: PriceVariant[];
  singlePrice: string;
  variantPrices: Record<string, string>;
  onSinglePriceChange: (value: string) => void;
  onVariantPriceChange: (variantId: string, value: string) => void;
};

export const priceRow = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 md:gap-3';

export function MenuPriceInput({ label, hideLabel, value, onChange, optional = false }: {
  label: string;
  hideLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className={hideLabel ? 'sr-only' : labelText}>{label}{optional && !hideLabel && ' (optional)'}</span>
      <span className="relative block">
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">₹</span>
        <input
          className={`${control} w-full min-w-0 pr-3 pl-7 tabular-nums`}
          inputMode="decimal"
          pattern="[0-9]+([.][0-9]*)?|[.][0-9]+"
          title="Enter a price of zero or more, for example 120 or 120.50"
          placeholder="0"
          required={!optional}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
    </label>
  );
}

export function MenuItemPriceInputs({ variants, singlePrice, variantPrices, onSinglePriceChange, onVariantPriceChange }: Props) {
  if (!variants.length) return <MenuPriceInput label="Price" value={singlePrice} onChange={onSinglePriceChange} optional />;
  return (
    <div className="flex flex-col gap-2 md:gap-3">
      <div aria-hidden className={`grid grid-cols-2 gap-2 md:gap-3 -mb-0.5 md:-mb-1.5 ${labelText}`}><span>Size</span><span>Price</span></div>
      {variants.map(({ id, name }) => (
        <div key={id} className="grid grid-cols-2 items-end gap-2 md:gap-3">
          <span aria-hidden className="flex min-h-12 items-center rounded-lg border border-line bg-paper px-3 text-body md:min-h-10">
            <span className="truncate">{name}</span>
          </span>
          <MenuPriceInput hideLabel label={`${name} price`}
            value={variantPrices[id] ?? (variants.length === 1 ? singlePrice : '')}
            onChange={(value) => onVariantPriceChange(id, value)} />
        </div>
      ))}
    </div>
  );
}
