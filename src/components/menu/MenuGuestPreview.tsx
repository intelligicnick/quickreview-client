import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Layers, Star, Utensils, Folder, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { catalogName } from '../../lib/catalog-copy';
import { featuredTileCardClass, featuredTileScrollerClass, guestListClass, type CatalogGuestLayout } from '../../lib/catalog-guest-layout';
import { guestPromoAllBrowse, showGuestCombosBlock, showGuestFeaturedBlock } from '../../lib/catalog-guest-promo';
import type { MenuCombo } from '../../lib/menu-combos';
import { menuCartStorageKey } from '../../lib/menu-guest-cart';
import { filterMenuCatalog, partitionGuestCatalogCategories, type PriceVariant } from '../../lib/menu-pricing';
import type { CartContext } from './MenuAddToCart';
import { MenuCatalogBanner } from './MenuCatalogBanner';
import { MenuCatalogCategoryPills, type MenuCatalogPillId } from './MenuCatalogCategoryPills';
import { MenuCatalogItem, type MenuCatalogItemModel } from './MenuCatalogItem';
import { MenuCatalogSearch } from './MenuCatalogSearch';
import { MenuGuestCartBar } from './MenuGuestCartBar';
import { MenuGuestComboCard } from './MenuGuestComboCard';
import { Clock } from 'lucide-react';
import type { MenuHours } from '../../lib/location-hours';
import { closedOrderFromLabel } from '../../lib/location-hours';
import type { RevisitCheckInResult } from '../../lib/revisit-check-in';

export type GuestCategory = { id: string; name: string; priceVariants?: PriceVariant[]; items: MenuCatalogItemModel[] };

function vegFilteredCategories(categories: GuestCategory[], vegOnly: boolean): GuestCategory[] {
  if (!vegOnly) return categories;
  return categories
    .map((category) => ({ ...category, items: category.items.filter((item) => !item.isNonVeg) }))
    .filter((category) => category.items.length > 0);
}

type Props = {
  locationName: string;
  address?: string | null;
  phone?: string | null;
  hours?: MenuHours | null;
  copy: { pageTitle: string; showVegBadge: boolean; guestBrowse?: boolean; tabs?: Array<{ id: string; label: string }>; unavailableItem?: string };
  categories: GuestCategory[];
  /** Supplied by the public page; otherwise derived from `categories`. */
  unavailableCategories?: GuestCategory[];
  unavailableSectionLabel?: string;
  priceVariantScope?: 'category' | 'product';
  activeCategoryId?: string;
  featuredTabLabel?: string;
  comboTabLabel?: string;
  combos?: MenuCombo[];
  catalogBannerUrl?: string | null;
  catalogGuestLayout?: CatalogGuestLayout;
  slug?: string;
  menuCartEnabled?: boolean;
  cartStorageVariant?: 'guest' | 'merchant' | 'preview';
  merchantTakeOrder?: { locationId: string; onPlaced?: () => void; counterSale?: boolean };
  /** Renders inside the small desktop phone frame. */
  compact?: boolean;
  showUnavailableFirst?: boolean;
  /** The live guest page rather than a merchant preview. */
  live?: {
    tableToken?: string | null;
    tableLabel?: string;
    guestMobile?: string;
    guestName?: string;
    revisitData?: RevisitCheckInResult | null;
    top?: ReactNode;
    footer?: ReactNode;
  };
};

/** Full vs pinned guest banner; keep delta in sync with collapse margin compensation below. */
export const GUEST_MENU_BANNER_EXPANDED = '9.75rem';
export const GUEST_MENU_BANNER_COLLAPSED = '4.5rem';
/** ponytail: 6.25rem = -mt-4 + banner shrink (9.75 - 4.5) */
/** The guest menu, shared by the public page and the merchant preview. */
export function MenuGuestPreview({
  locationName, address = null, phone = null, hours = null, copy, categories, unavailableCategories, unavailableSectionLabel,
  priceVariantScope = 'product', activeCategoryId = 'all', featuredTabLabel = 'Today’s special', comboTabLabel = 'Combos',
  combos = [], catalogBannerUrl = null, catalogGuestLayout: layout = 'list', slug = '', menuCartEnabled = false,
  cartStorageVariant = 'guest', merchantTakeOrder, compact = false, showUnavailableFirst = false, live,
}: Props) {
  const browse = Boolean(copy.guestBrowse);
  const [search, setSearch] = useState('');
  const [pill, setPill] = useState<MenuCatalogPillId>(activeCategoryId);
  const [vegOnly, setVegOnly] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    setPill(activeCategoryId);
    setSearch('');
    setVegOnly(false);
  }, [activeCategoryId]);

  function onPillChange(next: MenuCatalogPillId) {
    if (next === 'veg') {
      setVegOnly((on) => !on);
      return;
    }
    setPill(next);
    setVegOnly(false);
  }

  const orderingOpen = hours?.openNow ?? true;
  const closedNote = closedOrderFromLabel(hours ?? undefined);

  const { available, unavailable } = useMemo(
    () => (unavailableCategories ? { available: categories.filter((c) => c.items.length), unavailable: unavailableCategories } : partitionGuestCatalogCategories(categories)),
    [categories, unavailableCategories],
  );
  const menuCategories = useMemo(() => vegFilteredCategories(available, vegOnly), [available, vegOnly]);
  const searchActive = Boolean(search.trim());
  const promoPill = pill === 'featured' || pill === 'combos';
  const visible = useMemo(() => {
    if (searchActive) return filterMenuCatalog(menuCategories, search, 'all');
    if (pill === 'all') return menuCategories;
    return menuCategories.filter((c) => c.id === pill);
  }, [menuCategories, search, searchActive, pill]);
  const featured = useMemo(
    () => menuCategories.flatMap((category) => category.items.filter((item) => item.isFeatured).map((item) => ({ item, category }))),
    [menuCategories],
  );
  const liveCombos = useMemo(() => (vegOnly ? [] : combos.filter((combo) => combo.isAvailable)), [combos, vegOnly]);

  const showCombos = !vegOnly && showGuestCombosBlock(liveCombos.length, pill, searchActive);
  const showFeatured = showGuestFeaturedBlock(featured.length, pill, searchActive,
    guestPromoAllBrowse({ searchActive, pill, guestBrowse: browse, categoryId: promoPill ? 'all' : pill }));
  const hasUnavailable = unavailable.some((c) => c.items.length > 0);

  const placement = compact ? 'panel' : 'viewport';
  const bump = () => setRevision((n) => n + 1);
  const cartOn = (Boolean(merchantTakeOrder) || menuCartEnabled) && orderingOpen;
  const storageKey = slug && cartStorageVariant !== 'guest' ? menuCartStorageKey(slug, cartStorageVariant) : undefined;
  const cart: CartContext | undefined = cartOn && slug ? { slug, storageKey, revision, onChange: bump, compact, placement } : undefined;
  const unavailableTitle = unavailableSectionLabel ?? copy.tabs?.find((t) => t.id === 'unavailable')?.label ?? 'Not available';
  const Heading = live ? 'h2' : 'h3';
  const Body = live ? 'main' : 'div';
  const tile = layout === 'tile';
  const listClass = guestListClass(layout);
  const promoClass = tile ? featuredTileScrollerClass : listClass;

  const heading = (Icon: LucideIcon, text: string) => (
    <Heading className={cn('flex items-center gap-1.5 font-semibold text-brand [overflow-wrap:anywhere]', compact ? 'text-sm/[22px]' : 'gap-2! text-[17px]/[25px]')}>
      <Icon size={compact ? 16 : 20} aria-hidden />{text}
    </Heading>
  );
  const row = (item: MenuCatalogItemModel, category: GuestCategory, extra?: { promo?: boolean; off?: boolean }) => (
    <li key={item.id} className={extra?.promo && tile ? featuredTileCardClass : undefined}>
      <MenuCatalogItem layout={layout} item={item} category={category} showVegBadge={copy.showVegBadge}
        categoryScoped={priceVariantScope === 'category'} compact={compact} cart={extra?.off ? undefined : cart} placement={placement}
        unavailableLabel={extra?.off ? copy.unavailableItem ?? 'Not available' : undefined} />
    </li>
  );

  const toolbar = (
    <div className={cn('mx-auto flex w-full max-w-lg flex-col', compact ? 'gap-2' : 'gap-3')}>
      <MenuCatalogSearch compact={compact} value={search} onChange={setSearch} placeholder={browse ? 'Search items' : `Search ${catalogName(copy.pageTitle).toLowerCase()}`} />
      {(copy.showVegBadge || browse ? menuCategories.length > 1 : menuCategories.length > 0 && !searchActive) && (
        <MenuCatalogCategoryPills compact={compact} categories={menuCategories} active={vegOnly ? 'veg' : pill} onChange={onPillChange}
          featuredTabLabel={featuredTabLabel} showFeaturedPill={!browse && featured.length > 0}
          comboTabLabel={comboTabLabel} showComboPill={!browse && liveCombos.length > 0}
          showVegPill={copy.showVegBadge} />
      )}
    </div>
  );

  const unavailableBlock = !searchActive && hasUnavailable && (
    <section className={cn(!showUnavailableFirst && 'border-t border-line pt-4')}>
      <Heading className={cn('font-semibold text-body', compact ? 'text-sm/[22px]' : 'text-[17px]/[25px]')}>{unavailableTitle}</Heading>
      <div className="flex flex-col gap-3">
        {unavailable.map((category) => (
          <div key={category.id}>
            {unavailable.length > 1 && <p className="mt-2 text-[13px]/[18px] font-medium text-muted">{category.name}</p>}
            <ul className={listClass}>{category.items.map((item) => row(item, category, { off: true }))}</ul>
          </div>
        ))}
      </div>
    </section>
  );

  const empty = !visible.length && !showFeatured && !showCombos && (searchActive || !hasUnavailable || pill !== 'all');

  const [bannerCollapsed, setBannerCollapsed] = useState(false);
  const bannerCollapsedRef = useRef(false);
  useEffect(() => {
    if (compact) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      let next = bannerCollapsedRef.current;
      if (!next && y > 72) next = true;
      else if (next && y < 16) next = false;
      if (next === bannerCollapsedRef.current) return;
      bannerCollapsedRef.current = next;
      setBannerCollapsed(next);
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [compact]);

  const guestBannerH = compact ? undefined : (bannerCollapsed ? GUEST_MENU_BANNER_COLLAPSED : GUEST_MENU_BANNER_EXPANDED);

  return (
    <div className={cn('flex flex-col bg-white text-ink', compact ? 'relative h-full min-h-0 flex-1 overflow-hidden' : 'min-h-dvh')}
      style={guestBannerH ? { '--menu-banner-h': guestBannerH } as CSSProperties : undefined}>
      <MenuCatalogBanner compact={compact} collapsed={!compact && bannerCollapsed} locationName={locationName} address={address}
        phone={phone} hours={hours} bannerImageUrl={catalogBannerUrl} />
      <div className={cn('relative flex flex-1 flex-col rounded-t-[16px] bg-white',
        compact && 'min-h-0',
        !compact && 'transition-[margin-top] duration-300 ease-in-out',
        !compact && (bannerCollapsed ? '-mt-[6.25rem]' : '-mt-4'))}>
        <div className={cn('shrink-0 rounded-t-[16px] bg-white shadow-[0_1px_0_var(--color-line)]',
          compact ? 'px-3 pt-3 pb-2' : 'px-4 pt-3 pb-2',
          !compact && (live || !browse) && 'sticky z-20 bg-white',
          !compact && live && 'transition-[top] duration-300 ease-in-out',
          !compact && !live && !browse && 'top-14')}
          style={!compact && live ? { top: guestBannerH } as CSSProperties : undefined}>
          {toolbar}
        </div>
        <Body id={live ? 'main-content' : undefined} tabIndex={live ? -1 : undefined}
          className={cn('w-full flex-1 outline-none',
            compact ? 'min-h-0 overflow-y-auto overscroll-contain px-3 [scrollbar-width:none]' : 'mx-auto max-w-lg px-4',
            compact ? 'pt-1' : live ? 'pt-4' : 'pt-1',
            cart ? (compact ? 'pb-16' : 'pb-28') : 'pb-6')}>
          {live?.top}
          {closedNote && (
            <div className="mb-4 flex gap-2 rounded-lg border border-amber-line bg-amber-50 px-3 py-2.5 text-[13px]/[19px] text-amber-800">
              <Clock size={18} className="mt-0.5 shrink-0" aria-hidden />
              <p><span className="font-semibold">Closed now.</span> {closedNote}</p>
            </div>
          )}
          <div className={cn('flex flex-col', compact ? 'gap-3' : 'gap-5')}>
            {showUnavailableFirst && unavailableBlock}
            {showCombos && (
              <section>
                {heading(Layers, comboTabLabel)}
                <ul className={promoClass}>
                  {liveCombos.map((combo) => (
                    <li key={combo.id} className={tile ? featuredTileCardClass : undefined}><MenuGuestComboCard combo={combo} layout={layout} cart={cart} compact={compact} /></li>
                  ))}
                </ul>
              </section>
            )}
            {showFeatured && (
              <section>
                {heading(Star, featuredTabLabel)}
                <ul className={promoClass}>{featured.map(({ item, category }) => row(item, category, { promo: true }))}</ul>
              </section>
            )}
            {visible.map((category) => (
              <section key={category.id}>
                {heading(copy.showVegBadge ? Utensils : Folder, category.name)}
                <ul className={listClass}>{category.items.map((item) => row(item, category))}</ul>
              </section>
            ))}
            {empty && (
              <p role="status" className="py-8 text-center text-sm text-muted">
                {vegOnly && !searchActive ? 'No veg items here right now. Turn off Veg only to see the full menu.'
                  : searchActive ? 'No items match your search.' : pill !== 'all' ? 'Nothing here right now.' : 'Nothing listed yet. Check back soon.'}
              </p>
            )}
            {!showUnavailableFirst && unavailableBlock}
          </div>
          {live?.footer}
        </Body>
      </div>
      {cart && <MenuGuestCartBar key={storageKey ?? slug + (live?.tableToken ?? '')} placement={placement} raised={!live && !compact}
        slug={slug} storageKey={storageKey} merchantPlace={merchantTakeOrder} previewCheckout={cartStorageVariant === 'preview'}
        tableToken={live?.tableToken} tableLabel={live?.tableLabel}
        guestMobile={live?.guestMobile} guestName={live?.guestName} locationName={locationName} phone={phone}
        revisitData={live?.revisitData} revision={revision} onCartChange={bump} onCloseCart={bump} />}
    </div>
  );
}
