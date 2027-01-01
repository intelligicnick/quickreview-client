import { useState } from 'react';
import { cn } from '../../lib/cn';
import { formatInr, formatMenuItemPrice, itemPriceVariants, menuItemVariantRows, type PriceVariant, type PricedMenuItem } from '../../lib/menu-pricing';
import type { CatalogGuestLayout } from '../../lib/catalog-guest-layout';
import { plainMenuDescription } from '../../lib/menu-description';
import { cartLinesFor, MenuAddToCart, type CartContext } from './MenuAddToCart';
import { MenuItemDetailSheet } from './MenuItemDetailSheet';
import { VegMark } from './VegMark';
import { MenuItemImageCarousel } from './MenuItemImageCarousel';
import type { MenuPlacement } from './MenuSheet';

export type MenuCatalogItemModel = PricedMenuItem & {
  id: string;
  name: string;
  description: string | null;
  imageUrl?: string | null;
  imageUrls?: string[];
  isNonVeg: boolean;
  isAvailable?: boolean;
  isFeatured?: boolean;
  extras?: PricedMenuItem['extras'];
};

type Props = {
  layout: CatalogGuestLayout;
  item: MenuCatalogItemModel;
  category: { priceVariants?: PriceVariant[] };
  showVegBadge: boolean;
  categoryScoped: boolean;
  compact?: boolean;
  cart?: CartContext;
  placement?: MenuPlacement;
  unavailableLabel?: string;
};

export const guestText = (compact?: boolean) => ({
  name: compact ? 'text-[13px]/[17px] font-semibold' : 'text-base/[22px] font-semibold',
  desc: compact ? 'text-[11px]/[15px] text-muted' : 'text-[13px]/[19px] text-muted',
  price: compact ? 'text-xs/4 tabular-nums' : 'text-sm tabular-nums',
  row: compact ? 'flex items-center gap-2 py-2' : 'flex items-center gap-3 py-3',
  image: compact ? 'size-14 rounded-lg' : 'size-[76px] rounded-lg',
});

export function MenuCatalogItem({ layout, item, category, showVegBadge, categoryScoped, compact, cart, placement, unavailableLabel }: Props) {
  const [open, setOpen] = useState(false);
  const t = guestText(compact);
  const unavailable = Boolean(unavailableLabel);
  const variants = itemPriceVariants(item, category.priceVariants ?? [], categoryScoped);
  const rows = menuItemVariantRows(item, variants);
  const price = formatMenuItemPrice(item);
  const lines = cart && !unavailable ? cartLinesFor(item.id, item.name, item, variants) : [];
  const mark = showVegBadge ? <VegMark isNonVeg={item.isNonVeg} /> : null;
  const description = plainMenuDescription(item.description);
  const priceLines = (max = rows.length) => rows.length
    ? <>{rows.slice(0, max).map((row, i) => <span key={i} className="block truncate">{row.name} {formatInr(row.priceInr)}</span>)}
      {rows.length > max && <span className="block text-muted">+{rows.length - max} more</span>}</>
    : price !== '—' && <span className="block">{price}</span>;
  const soldOut = unavailable && <span className={cn('block font-semibold text-body', compact ? 'text-[11px]/[15px]' : 'text-xs/[17px]')}>{unavailableLabel}</span>;
  const action = (wide?: boolean) => cart && lines.length > 0 && (
    <MenuAddToCart cart={cart} lines={lines} itemId={item.id} item={item} variants={variants} itemExtras={item.extras} wide={wide} />
  );
  const name = <span className={cn('block [overflow-wrap:anywhere]', t.name, unavailable ? 'text-muted' : 'text-ink')}>{mark}{item.name}</span>;

  const sheet = open && (
    <MenuItemDetailSheet onClose={() => setOpen(false)} name={item.name} description={item.description} imageUrls={item.imageUrls} imageUrl={item.imageUrl}
      vegMark={mark} placement={placement}
      footer={cart && lines.length > 0 && (price !== '—' || unavailable) ? (
          <div className="flex items-center justify-between gap-3">
            <div className="font-semibold tabular-nums">{priceLines()}{soldOut}</div>
            <MenuAddToCart cart={cart} lines={lines} itemId={item.id} item={item} variants={variants} itemExtras={item.extras} />
          </div>
        ) : undefined} />
  );

  if (layout === 'tile') {
    return (
      <div className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white">
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-0 flex-1 cursor-pointer flex-col text-left focus-visible:-outline-offset-2!">
          <MenuItemImageCarousel imageUrls={item.imageUrls} imageUrl={item.imageUrl} alt="" className={cn('w-full', compact ? 'h-20' : 'h-28')} />
          <span className={cn('flex w-full flex-1 flex-col gap-0.5', compact ? 'p-1.5' : 'p-2.5')}>
            <span className={cn('line-clamp-2 font-semibold [overflow-wrap:anywhere]', compact ? 'text-[13px]/[17px]' : 'text-sm', unavailable ? 'text-muted' : 'text-ink')}>{mark}{item.name}</span>
            {description && <span className="line-clamp-1 text-xs/[17px] text-muted">{description}</span>}
            <span className={cn('mt-auto block pt-1', t.price, unavailable ? 'text-muted' : 'text-ink')}>{priceLines(2)}</span>
            {soldOut}
          </span>
        </button>
        {lines.length > 0 && <div className={compact ? 'px-1.5 pb-1.5' : 'px-2.5 pb-2.5'}>{action(true)}</div>}
        {sheet}
      </div>
    );
  }

  return (
    <div className={t.row}>
      <button type="button" onClick={() => setOpen(true)} className={cn('flex min-w-0 flex-1 cursor-pointer items-center rounded-lg text-left', compact ? 'gap-2' : 'gap-3')}>
        <MenuItemImageCarousel imageUrls={item.imageUrls} imageUrl={item.imageUrl} alt="" className={t.image} />
        <span className="min-w-0 flex-1">
          {name}
          {description && <span className={cn('line-clamp-2 [overflow-wrap:anywhere]', t.desc)}>{description}</span>}
        </span>
      </button>
      <div className={cn('flex max-w-[45%] shrink-0 flex-col items-end text-right', compact ? 'gap-1' : 'gap-1.5')}>
        <div className={cn('max-w-full', t.price, unavailable ? 'text-muted' : 'text-ink')}>{priceLines(3)}</div>
        {soldOut}
        {action()}
      </div>
      {sheet}
    </div>
  );
}
