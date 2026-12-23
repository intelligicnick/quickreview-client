import { useState, type ReactNode } from 'react';
import { MenuClampedDescription } from './MenuClampedDescription';
import { MenuItemDetailSheet } from './MenuItemDetailSheet';
import { MenuItemImageCarousel, type MenuImagePlaceholder } from './MenuItemImageCarousel';
import {
  formatMenuItemPrice,
  formatMenuItemPriceDetail,
  itemPriceVariants,
  type PriceVariant,
  type PricedMenuItem,
} from '../../lib/menu-pricing';
import type { CatalogGuestLayout } from '../../lib/catalog-guest-layout';

export type MenuCatalogItemModel = PricedMenuItem & {
  id: string;
  name: string;
  description: string | null;
  imageUrl?: string | null;
  imageUrls?: string[];
  isNonVeg: boolean;
  isAvailable?: boolean;
  isFeatured?: boolean;
};

type CategorySlice = {
  priceVariants?: PriceVariant[];
};

type Props = {
  layout: CatalogGuestLayout;
  item: MenuCatalogItemModel;
  category: CategorySlice;
  showVegBadge: boolean;
  imagePlaceholder: MenuImagePlaceholder;
  categoryScoped: boolean;
  /** Smaller type/image for merchant phone preview */
  compact?: boolean;
  featured?: boolean;
  cartEnabled?: boolean;
  cartSlot?: ReactNode;
  /** Bottom sheet positions inside phone preview when `panel`. */
  detailPlacement?: 'viewport' | 'panel';
  unavailable?: boolean;
  unavailableLabel?: string;
};

function VegMark({
  showVegBadge,
  isNonVeg,
  compact,
}: {
  showVegBadge: boolean;
  isNonVeg: boolean;
  compact?: boolean;
}) {
  if (!showVegBadge) return null;
  if (compact) {
    return (
      <span
        className={`mr-1.5 inline-block h-2 w-2 rounded-full ${isNonVeg ? 'bg-red-500' : 'bg-emerald-500'}`}
        aria-hidden
      />
    );
  }
  return (
    <span
      className={`mr-2 inline-block h-2.5 w-2.5 rounded-sm border ${
        isNonVeg ? 'border-red-700 bg-red-600' : 'border-green-700 bg-green-600'
      }`}
      aria-hidden
    />
  );
}

export function MenuCatalogItem({
  layout,
  item,
  category,
  showVegBadge,
  imagePlaceholder,
  categoryScoped,
  compact = false,
  featured = false,
  cartEnabled = false,
  cartSlot = null,
  detailPlacement = 'viewport',
  unavailable = false,
  unavailableLabel = 'Not available',
}: Props) {
  const [detailOpen, setDetailOpen] = useState(false);
  const variants = itemPriceVariants(item, category.priceVariants ?? [], categoryScoped);
  const price = formatMenuItemPrice(item);
  const detail =
    variants.length > 1 && item.variantPrices?.length
      ? formatMenuItemPriceDetail(item, variants)
      : null;
  const hidePriceForMultiVariantCart = cartEnabled && variants.length > 1;
  const descClass = compact ? 'text-[11px] leading-snug text-muted' : 'text-sm text-muted';
  const nameClass = compact
    ? 'text-[13px] font-semibold leading-snug'
    : 'font-semibold';
  const priceClass = compact
    ? 'text-[13px] font-bold tabular-nums whitespace-nowrap'
    : 'text-right font-semibold tabular-nums whitespace-nowrap';

  const sheetPrice =
    price !== '—' && !hidePriceForMultiVariantCart && !cartSlot ? price : null;

  const openDetail = () => setDetailOpen(true);
  const detailTapClass =
    'cursor-pointer border-0 bg-transparent p-0 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/40';
  const unavailableShell = unavailable ? 'opacity-80' : '';
  const unavailableBadge = unavailable ? (
    <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wide text-muted">
      {unavailableLabel}
    </span>
  ) : null;

  const detailSheet = (
    <MenuItemDetailSheet
      open={detailOpen}
      onClose={() => setDetailOpen(false)}
      name={item.name}
      description={item.description}
      imageUrls={item.imageUrls}
      imageUrl={item.imageUrl}
      imagePlaceholder={imagePlaceholder}
      vegMark={
        <VegMark showVegBadge={showVegBadge} isNonVeg={item.isNonVeg} compact={layout === 'tile' || compact} />
      }
      priceLabel={sheetPrice}
      cartSlot={cartSlot}
      placement={detailPlacement}
    />
  );

  if (layout === 'tile') {
    const imageH = compact ? 'h-24' : 'h-28';
    const tileName = compact
      ? 'text-[13px] font-semibold leading-snug'
      : 'text-[13px] font-semibold leading-snug line-clamp-2';
    const tileDesc = compact ? 'text-[11px] leading-snug text-muted' : 'text-xs leading-snug text-muted';
    return (
      <>
      <article
        className={`flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm ${unavailableShell} ${
          featured ? 'ring-1 ring-brand/25 bg-brand/5' : ''
        } ${unavailable ? 'border-dashed bg-paper' : ''}`}
      >
        <button
          type="button"
          className={`flex min-h-0 flex-1 flex-col ${detailTapClass}`}
          onClick={openDetail}
          aria-label={`View details for ${item.name}`}
        >
          <div className={`${imageH} w-full shrink-0 overflow-hidden bg-surface-2`}>
            <MenuItemImageCarousel
              imageUrls={item.imageUrls}
              imageUrl={item.imageUrl}
              alt={item.name}
              placeholder={imagePlaceholder}
              size="tile"
              embedded
            />
          </div>
          <div className={`flex min-h-0 flex-1 flex-col ${compact ? 'p-1.5 pt-1' : 'p-2 pt-1.5'}`}>
            <div className="min-h-0 flex-1">
              <p className={`min-w-0 ${tileName}`}>
                <VegMark showVegBadge={showVegBadge} isNonVeg={item.isNonVeg} compact />
                {item.name}
              </p>
              {unavailableBadge}
              <MenuClampedDescription text={item.description} lineClamp={1} className={tileDesc} />
              {!cartSlot && detail && detail !== price ? (
                <p className="mt-0.5 text-[10px] text-muted">{detail}</p>
              ) : null}
            </div>
          </div>
        </button>
          <div
            className={`mt-0 shrink-0 border-t border-line/50 pt-1.5 ${compact ? 'px-1.5 pb-1.5' : 'px-2 pb-2'}`}
          >
            {unavailable ? (
              price !== '—' ? (
                <p className="text-center text-xs font-semibold tabular-nums text-muted">{price}</p>
              ) : null
            ) : cartSlot ?? (
              price !== '—' ? (
                <p className="text-sm font-bold tabular-nums text-ink">{price}</p>
              ) : null
            )}
          </div>
      </article>
      {detailSheet}
      </>
    );
  }

  const listShell = featured
    ? 'flex overflow-hidden rounded-2xl border border-brand/20 bg-brand/5 shadow-sm'
    : compact
      ? 'flex overflow-hidden rounded-xl border border-line bg-white text-left shadow-sm'
      : 'flex overflow-hidden rounded-2xl border border-line bg-white shadow-sm';
  const listImageCol = compact ? 'w-[4.75rem] shrink-0 self-stretch' : 'w-24 shrink-0 self-stretch';
  const listBodyPad = compact ? 'py-2 pl-2 pr-1' : 'py-3 pl-3 pr-2';
  const listCartPad = compact ? 'py-2 pr-2' : 'py-3 pr-3';

  const showStandalonePrice =
    price !== '—' && !hidePriceForMultiVariantCart && !cartSlot;
  const showDetailLine =
    detail && !hidePriceForMultiVariantCart && detail !== price && !cartEnabled;

  return (
    <>
    <div className={`${listShell} ${unavailableShell} ${unavailable ? 'border-dashed bg-paper' : ''}`}>
      <button
        type="button"
        className={`${listImageCol} ${detailTapClass} min-h-[3.5rem]`}
        onClick={openDetail}
        aria-label={`View details for ${item.name}`}
      >
        <MenuItemImageCarousel
          imageUrls={item.imageUrls}
          imageUrl={item.imageUrl}
          alt=""
          placeholder={imagePlaceholder}
          embedded
        />
      </button>
      <button
        type="button"
        className={`flex min-h-[3.5rem] min-w-0 flex-1 flex-col justify-center ${listBodyPad} ${detailTapClass}`}
        onClick={openDetail}
      >
        <p className={`min-w-0 ${nameClass}`}>
          <VegMark showVegBadge={showVegBadge} isNonVeg={item.isNonVeg} compact={compact} />
          {item.name}
        </p>
        {unavailableBadge}
        <MenuClampedDescription text={item.description} lineClamp={2} className={descClass} />
        {showDetailLine ? (
          <p className={`mt-0.5 text-xs leading-snug text-muted ${compact ? 'text-[10px]' : ''}`}>
            {detail}
          </p>
        ) : null}
      </button>
      {unavailable ? (
        <div className={`flex w-[5.75rem] shrink-0 flex-col items-center justify-center self-stretch ${listCartPad}`}>
          {price !== '—' ? (
            <p className={`text-center text-sm font-semibold tabular-nums text-muted ${compact ? 'text-xs' : ''}`}>
              {price}
            </p>
          ) : null}
        </div>
      ) : cartSlot || showStandalonePrice ? (
        <div className={`flex w-[5.75rem] shrink-0 flex-col items-stretch self-stretch ${listCartPad}`}>
          {showStandalonePrice ? (
            <p className={`text-center ${priceClass}`}>{price}</p>
          ) : null}
          {cartSlot}
        </div>
      ) : null}
    </div>
    {detailSheet}
    </>
  );
}