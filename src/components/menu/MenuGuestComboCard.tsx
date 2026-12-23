import type { MenuCombo } from '../../lib/menu-combos';
import { formatInr } from '../../lib/menu-pricing';
import { MenuComboAddToCart } from './MenuComboAddToCart';
import { MenuComboCombinedImage } from './MenuComboCombinedImage';
import type { MenuImagePlaceholder } from './MenuItemImageCarousel';
import type { CatalogGuestLayout } from '../../lib/catalog-guest-layout';

type Props = {
  combo: MenuCombo;
  slug: string;
  cartEnabled: boolean;
  layout: CatalogGuestLayout;
  revision: number;
  onCartBump: () => void;
  imagePlaceholder?: MenuImagePlaceholder;
  compact?: boolean;
};

export function MenuGuestComboCard({
  combo,
  slug,
  cartEnabled,
  layout,
  revision,
  onCartBump,
  imagePlaceholder = 'food',
  compact = false,
}: Props) {
  const cartSlot =
    cartEnabled && combo.isAvailable ? (
      <MenuComboAddToCart
        slug={slug}
        combo={combo}
        revision={revision}
        onAdded={onCartBump}
        compact={layout === 'tile' || compact}
        layout={layout === 'tile' ? 'tile' : 'stack'}
      />
    ) : null;

  const imageBlock = (
    <MenuComboCombinedImage
      lines={combo.lines}
      comboName={combo.name}
      placeholder={imagePlaceholder}
      embedded
    />
  );

  if (layout === 'tile') {
    const imageH = compact ? 'h-24' : 'h-28';
    return (
      <article className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm">
        <div className={`${imageH} w-full shrink-0 overflow-hidden bg-surface-2`}>{imageBlock}</div>
        <div className={`flex min-h-0 flex-1 flex-col ${compact ? 'p-1.5 pt-1' : 'p-2 pt-1.5'}`}>
          <h3 className={`line-clamp-2 font-semibold text-ink ${compact ? 'text-[13px]' : 'text-sm'}`}>
            {combo.name}
          </h3>
          <ul className="mt-1 space-y-0.5 text-[11px] text-muted">
            {combo.lines.map((line, i) => (
              <li key={i} className="line-clamp-1">
                {line.name}
                {line.variantLabel ? ` · ${line.variantLabel}` : ''}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[10px] text-muted">
            <span className="line-through">{formatInr(combo.subtotalInr)}</span>
            {combo.savingsInr > 0 ? ` · save ${formatInr(combo.savingsInr)}` : null}
          </p>
        </div>
        <div
          className={`mt-0 shrink-0 border-t border-line/50 pt-1.5 ${compact ? 'px-1.5 pb-1.5' : 'px-2 pb-2'}`}
        >
          {cartSlot}
        </div>
      </article>
    );
  }

  const listImageCol = compact ? 'w-[4.75rem] shrink-0 self-stretch' : 'w-24 shrink-0 self-stretch';
  const listBodyPad = compact ? 'py-2 pl-2 pr-1' : 'py-3 pl-3 pr-2';
  const listCartPad = compact ? 'py-2 pr-2' : 'py-3 pr-3';

  return (
    <article className="flex overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <div className={`${listImageCol} min-h-[3.5rem]`}>{imageBlock}</div>
      <div className={`flex min-h-[3.5rem] min-w-0 flex-1 flex-col justify-center ${listBodyPad}`}>
        <h3 className={`font-semibold text-ink ${compact ? 'text-[13px]' : 'text-base'}`}>{combo.name}</h3>
        <ul className={`mt-1 space-y-0.5 text-muted ${compact ? 'text-[11px]' : 'text-sm'}`}>
          {combo.lines.map((line, i) => (
            <li key={i} className="line-clamp-1">
              {line.name}
              {line.variantLabel ? ` (${line.variantLabel})` : ''}
            </li>
          ))}
        </ul>
        <p className={`mt-1 tabular-nums ${compact ? 'text-xs' : 'text-sm'}`}>
          <span className="text-muted line-through">{formatInr(combo.subtotalInr)}</span>{' '}
          <span className="font-bold text-brand">{formatInr(combo.comboPriceInr)}</span>
          {combo.savingsInr > 0 ? (
            <span className="text-muted"> · save {formatInr(combo.savingsInr)}</span>
          ) : null}
        </p>
      </div>
      {cartSlot ? (
        <div className={`flex w-[5.75rem] shrink-0 flex-col items-stretch justify-center self-stretch ${listCartPad}`}>
          {cartSlot}
        </div>
      ) : null}
    </article>
  );
}