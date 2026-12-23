import { useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import type { MenuCombo } from '../../lib/menu-combos';
import { MenuGuestCombosList } from './MenuGuestCombosList';
import { MenuAddToCart } from './MenuAddToCart';
import { MenuCatalogSearch } from './MenuCatalogSearch';
import { MenuGuestCartBar, bumpMenuCartRevision } from './MenuGuestCartBar';
import {
  filterMenuCatalog,
  partitionGuestCatalogCategories,
  itemPriceVariants,
  type PriceVariant,
} from '../../lib/menu-pricing';
import {
  featuredTileCardClass,
  featuredTileScrollerClass,
  type CatalogGuestLayout,
} from '../../lib/catalog-guest-layout';
import {
  guestPromoAllBrowse,
  showGuestCombosBlock,
  showGuestFeaturedBlock,
} from '../../lib/catalog-guest-promo';
import { MenuCatalogBanner } from './MenuCatalogBanner';
import { MenuCatalogBrowseToolbar } from './MenuCatalogBrowseToolbar';
import {
  MenuCatalogCategoryPills,
  type MenuCatalogPillId,
} from './MenuCatalogCategoryPills';
import { MenuCatalogItem, type MenuCatalogItemModel } from './MenuCatalogItem';
import { MenuGuestUnavailableSection } from './MenuGuestUnavailableSection';
import { BrandMark } from '../BrandMark';
import { GuestPreviewHeading, MobileScreenFrame } from '../MobileScreenFrame';
import type { MenuImagePlaceholder } from './MenuItemImageCarousel';

type MenuItem = MenuCatalogItemModel;

type MenuCategory = {
  id: string;
  name: string;
  priceVariants?: PriceVariant[];
  items: MenuItem[];
};

type MenuCopy = {
  pageTitle: string;
  showVegBadge: boolean;
  guestBrowse?: boolean;
  tabs?: Array<{ id: string; label: string }>;
  unavailableItem?: string;
  comboTabLabel?: string;
};

type Props = {
  locationName: string;
  address?: string | null;
  phone?: string | null;
  copy: MenuCopy;
  categories: MenuCategory[];
  imagePlaceholder?: MenuImagePlaceholder;
  locked?: boolean;
  priceVariantScope?: 'category' | 'product';
  activeCategoryId?: string | 'all' | 'featured' | 'combos' | null;
  featuredTabLabel?: string;
  comboTabLabel?: string;
  combos?: MenuCombo[];
  catalogBannerUrl?: string | null;
  catalogGuestLayout?: CatalogGuestLayout;
  slug?: string;
  menuCartEnabled?: boolean;
};

export function MenuGuestPreview({
  locationName,
  address = null,
  phone,
  copy,
  categories,
  imagePlaceholder = 'retail',
  locked = false,
  priceVariantScope = 'product',
  activeCategoryId = null,
  featuredTabLabel = "Today's Special",
  comboTabLabel = 'Combos',
  combos = [],
  catalogBannerUrl = null,
  catalogGuestLayout = 'list',
  slug = '',
  menuCartEnabled = false,
}: Props) {
  const categoryScoped = priceVariantScope === 'category';
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string | 'all'>('all');
  const [previewCategoryId, setPreviewCategoryId] = useState<MenuCatalogPillId | null>(null);
  const [cartRevision, setCartRevision] = useState(0);
  const searchActive = Boolean(search.trim());
  const itemListClass =
    catalogGuestLayout === 'tile' ? 'mt-2 grid grid-cols-2 gap-2' : 'mt-2 space-y-2';

  const { available: guestCategories, unavailable: unavailableCategories } = useMemo(
    () => partitionGuestCatalogCategories(categories),
    [categories],
  );
  const unavailableSectionLabel =
    copy.tabs?.find((t) => t.id === 'unavailable')?.label ?? 'Not available';
  const unavailableItemLabel = copy.unavailableItem ?? 'Not available';

  const menuCombos = useMemo(
    () => combos.filter((combo) => combo.isAvailable),
    [combos],
  );

  const pillCategoryId: MenuCatalogPillId =
    activeCategoryId === 'all' || activeCategoryId === 'featured' || activeCategoryId === 'combos'
      ? activeCategoryId
      : (activeCategoryId ?? previewCategoryId ?? 'all');

  const visibleCategories = useMemo(() => {
    if (searchActive) {
      return filterMenuCatalog(guestCategories, search, 'all');
    }
    if (!copy.guestBrowse) {
      if (pillCategoryId === 'featured') return [];
      if (pillCategoryId !== 'all') {
        const row = guestCategories.find((c) => c.id === pillCategoryId);
        return row ? [row] : [];
      }
      return guestCategories;
    }
    return filterMenuCatalog(guestCategories, search, categoryId);
  }, [guestCategories, copy.guestBrowse, search, categoryId, pillCategoryId, searchActive, menuCombos.length]);

  const featuredItems = useMemo(() => {
    const rows: { item: MenuItem; category: MenuCategory }[] = [];
    for (const category of guestCategories) {
      for (const item of category.items) {
        if (item.isFeatured && item.isAvailable !== false) {
          rows.push({ item, category });
        }
      }
    }
    return rows;
  }, [guestCategories]);

  const promoAllBrowse = guestPromoAllBrowse({
    searchActive,
    pill: pillCategoryId,
    guestBrowse: Boolean(copy.guestBrowse),
    categoryId,
  });
  const showCombosBlock = showGuestCombosBlock(
    menuCombos.length,
    pillCategoryId,
    searchActive,
  );
  const showFeaturedBlock = showGuestFeaturedBlock(
    featuredItems.length,
    pillCategoryId,
    searchActive,
    promoAllBrowse,
  );

  function cartSlotFor(item: MenuItem, category: MenuCategory) {
    if (!menuCartEnabled || !slug) return null;
    const variants = itemPriceVariants(item, category.priceVariants ?? [], categoryScoped);
    return (
      <MenuAddToCart
        compact
        layout={catalogGuestLayout === 'tile' ? 'tile' : 'stack'}
        slug={slug}
        itemId={item.id}
        name={item.name}
        item={item}
        variants={variants}
        revision={cartRevision}
        onAdded={() => bumpMenuCartRevision(setCartRevision)}
      />
    );
  }

  return (
    <div className="space-y-3">
      <GuestPreviewHeading>Live guest preview</GuestPreviewHeading>
      <MobileScreenFrame>
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-paper">
          {locked ? (
            <div
              className="absolute inset-0 z-10 flex items-center justify-center bg-paper/90 px-4 text-center backdrop-blur-[1px]"
              aria-hidden
            >
              <p className="text-sm font-semibold text-muted">Activate Quick Commerce to publish</p>
            </div>
          ) : null}

          <div className="shrink-0">
            <MenuCatalogBanner
              pageTitle={copy.pageTitle}
              locationName={locationName}
              address={address}
              phone={phone ?? null}
              bannerImageUrl={catalogBannerUrl}
            />
          </div>

          {!copy.guestBrowse ? (
            <div className="shrink-0 border-b border-line/80 bg-paper px-3 py-2">
              <MenuCatalogSearch
                compact
                value={search}
                onChange={setSearch}
                placeholder={`Search ${copy.pageTitle.toLowerCase()}…`}
              />
            </div>
          ) : null}

          {!copy.guestBrowse && guestCategories.length > 0 && !searchActive ? (
            <div className="sticky top-0 z-10 shrink-0 border-b border-line/80 bg-paper/95 px-3 py-2 backdrop-blur-sm">
              <MenuCatalogCategoryPills
                categories={guestCategories}
                active={pillCategoryId}
                featuredTabLabel={featuredTabLabel}
                showFeaturedPill={featuredItems.length > 0}
                comboTabLabel={comboTabLabel}
                showComboPill={menuCombos.length > 0}
                onChange={setPreviewCategoryId}
              />
            </div>
          ) : null}

          <div
            className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-3 ${
              menuCartEnabled ? 'pb-16' : 'pb-3'
            }`}
          >
            {copy.guestBrowse ? (
              <MenuCatalogBrowseToolbar
                search={search}
                categoryId={categoryId}
                categories={guestCategories}
                onSearchChange={setSearch}
                onCategoryChange={setCategoryId}
              />
            ) : null}

            {showCombosBlock ? (
              <MenuGuestCombosList
                variant="preview"
                combos={menuCombos}
                title={comboTabLabel}
                slug={slug}
                cartEnabled={menuCartEnabled}
                layout={catalogGuestLayout}
                revision={cartRevision}
                imagePlaceholder={imagePlaceholder}
                onCartBump={() => bumpMenuCartRevision(setCartRevision)}
              />
            ) : null}

            {showFeaturedBlock ? (
              <section className="mt-4">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-brand">
                  <Star className="h-4 w-4 fill-brand/20" aria-hidden />
                  {featuredTabLabel}
                </h3>
                <ul
                  className={
                    catalogGuestLayout === 'tile' ? featuredTileScrollerClass : itemListClass
                  }
                >
                  {featuredItems.map(({ item, category }) => (
                    <li
                      key={item.id}
                      className={catalogGuestLayout === 'tile' ? featuredTileCardClass : undefined}
                    >
                      <MenuCatalogItem
                        layout={catalogGuestLayout}
                        item={item}
                        category={category}
                        showVegBadge={copy.showVegBadge}
                        imagePlaceholder={imagePlaceholder}
                        categoryScoped={categoryScoped}
                        compact
                        featured
                        cartEnabled={menuCartEnabled}
                        cartSlot={cartSlotFor(item, category)}
                        detailPlacement="panel"
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="mt-4 space-y-5">
              {visibleCategories.length === 0 && !showCombosBlock && !showFeaturedBlock ? (
                <p className="text-center text-xs text-muted">
                  {copy.guestBrowse && (search.trim() || categoryId !== 'all')
                    ? 'No products match your search.'
                    : 'Nothing listed yet.'}
                </p>
              ) : (
                visibleCategories.map((category) => (
                  <section key={category.id}>
                    <h3 className="text-sm font-bold text-ink">{category.name}</h3>
                    <ul className={itemListClass}>
                      {category.items.map((item) => (
                          <li key={item.id}>
                            <MenuCatalogItem
                              layout={catalogGuestLayout}
                              item={item}
                              category={category}
                              showVegBadge={copy.showVegBadge}
                              imagePlaceholder={imagePlaceholder}
                              categoryScoped={categoryScoped}
                              compact
                              cartEnabled={menuCartEnabled}
                              cartSlot={cartSlotFor(item, category)}
                              detailPlacement="panel"
                            />
                          </li>
                        ))}
                    </ul>
                  </section>
                ))
              )}
            </div>

            {!searchActive &&
            unavailableCategories.reduce((n, c) => n + c.items.length, 0) > 0 ? (
              <MenuGuestUnavailableSection
                title={unavailableSectionLabel}
                categories={unavailableCategories}
                layout={catalogGuestLayout}
                listClass={itemListClass}
                showCategoryHeadings
                renderItem={(category, item) => (
                  <MenuCatalogItem
                    layout={catalogGuestLayout}
                    item={item as MenuItem}
                    category={category as MenuCategory}
                    showVegBadge={copy.showVegBadge}
                    imagePlaceholder={imagePlaceholder}
                    categoryScoped={categoryScoped}
                    compact
                    unavailable
                    unavailableLabel={unavailableItemLabel}
                    detailPlacement="panel"
                  />
                )}
              />
            ) : null}
          </div>

          {menuCartEnabled && slug ? (
            <MenuGuestCartBar
              placement="panel"
              slug={slug}
              locationName={locationName}
              phone={phone ?? null}
              revision={cartRevision}
            />
          ) : null}

          <footer className="shrink-0 border-t border-line/80 bg-white px-3 py-2 text-center">
            <p className="text-[9px] font-semibold uppercase tracking-wider text-muted">
              Powered by <BrandMark className="inline h-3 align-middle opacity-70" />
            </p>
          </footer>
        </div>
      </MobileScreenFrame>
    </div>
  );
}