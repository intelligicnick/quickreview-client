import { useEffect, useMemo, useState } from 'react';
import { useMatch, useParams } from 'react-router-dom';
import { Star } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import {
  GuestPlanBlocked,
  guestPlanBlockFromApiError,
  type GuestPlanBlockReason,
} from '../../components/GuestPlanBlocked';
import { BrandMark } from '../../components/BrandMark';
import { MenuCatalogBanner } from '../../components/menu/MenuCatalogBanner';
import { MenuCatalogBrowseToolbar } from '../../components/menu/MenuCatalogBrowseToolbar';
import {
  MenuCatalogCategoryPills,
  type MenuCatalogPillId,
} from '../../components/menu/MenuCatalogCategoryPills';
import { MenuCatalogSearch } from '../../components/menu/MenuCatalogSearch';
import { MenuCatalogItem } from '../../components/menu/MenuCatalogItem';
import { MenuGuestUnavailableSection } from '../../components/menu/MenuGuestUnavailableSection';
import type { MenuImagePlaceholder } from '../../components/menu/MenuItemImageCarousel';
import {
  categoriesWithGuestVisibleItems,
  filterMenuCatalog,
  itemPriceVariants,
  type PriceVariant,
  type PricedMenuItem,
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
import { MenuAddToCart } from '../../components/menu/MenuAddToCart';
import { MenuGuestCombosList } from '../../components/menu/MenuGuestCombosList';
import type { MenuCombo } from '../../lib/menu-combos';
import { MenuGuestRevisitCard } from '../../components/menu/MenuGuestRevisitCard';
import { MenuGuestCartBar, bumpMenuCartRevision } from '../../components/menu/MenuGuestCartBar';
import { MenuStoreGuestGate } from '../../components/menu/MenuStoreGuestGate';
import { normalizeMobile } from '../../lib/normalize-mobile';
import { revisitGuestWallet, type RevisitCheckInResult } from '../../lib/revisit-check-in';
import {
  clearStoreGuestSession,
  readStoreGuestSession,
  type StoreGuestSession,
} from '../../lib/store-guest-session';

type PublicMenu = {
  quickRevisitPath?: string | null;
  revisitCode?: string | null;
  revisitCustomerNameMode?: 'optional' | 'required' | null;
  catalogBannerUrl?: string | null;
  locationName: string;
  address: string | null;
  phone: string | null;
  presentation?: string;
  copy: {
    pageTitle: string;
    showVegBadge: boolean;
    guestBrowse?: boolean;
    featuredTabLabel?: string;
    comboTabLabel?: string;
    unavailableSectionLabel?: string;
    unavailableItemLabel?: string;
  };
  imagePlaceholder?: MenuImagePlaceholder;
  priceVariantScope?: 'category' | 'product';
  menuCartEnabled?: boolean;
  catalogGuestLayout?: CatalogGuestLayout;
  combos?: MenuCombo[];
  categories: Array<{
    id: string;
    name: string;
    priceVariants?: PriceVariant[];
    items: Array<
      PricedMenuItem & {
        id: string;
        name: string;
        description: string | null;
        imageUrl?: string | null;
        imageUrls?: string[];
        isNonVeg: boolean;
        isFeatured?: boolean;
        isCombo?: boolean;
        isAvailable?: boolean;
      }
    >;
  }>;
  unavailableCategories?: PublicMenu['categories'];
};

type MenuCategory = PublicMenu['categories'][number];

export function MenuPage() {
  const { slug = '' } = useParams();
  const isStoreHub = Boolean(useMatch({ path: '/go/:slug', end: true }));
  const [menu, setMenu] = useState<PublicMenu | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planBlock, setPlanBlock] = useState<GuestPlanBlockReason | null>(null);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string | 'all'>('all');
  const [menuCategoryPill, setMenuCategoryPill] = useState<MenuCatalogPillId>('all');
  const [cartRevision, setCartRevision] = useState(0);
  const [guestSession, setGuestSession] = useState<StoreGuestSession | null>(null);
  const [revisitData, setRevisitData] = useState<RevisitCheckInResult | null>(null);
  const [guestBootstrapping, setGuestBootstrapping] = useState(false);

  const needsGuestIdentify = Boolean(
    menu && isStoreHub && (menu.revisitCode || menu.menuCartEnabled),
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await api<PublicMenu>(`/api/public/menu/${encodeURIComponent(slug)}`, { auth: false });
        if (!cancelled) {
          setMenu(data);
          setPlanBlock(null);
        }
      } catch (err) {
        if (!cancelled) {
          setPlanBlock(guestPlanBlockFromApiError(err));
          setError(err instanceof ApiError ? err.message : 'This menu is not available');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!menu || !needsGuestIdentify) {
      setGuestBootstrapping(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      setGuestBootstrapping(true);
      const saved = readStoreGuestSession(slug);
      if (!saved) {
        if (!cancelled) setGuestBootstrapping(false);
        return;
      }
      const normalized = normalizeMobile(saved.mobile);
      if (!normalized.ok) {
        clearStoreGuestSession(slug);
        if (!cancelled) setGuestBootstrapping(false);
        return;
      }
      if (menu.revisitCode) {
        try {
          const dashboard = await revisitGuestWallet(menu.revisitCode, saved.mobile);
          if (!cancelled) {
            setGuestSession(saved);
            setRevisitData(dashboard);
          }
        } catch {
          if (!cancelled) clearStoreGuestSession(slug);
        }
      } else if (!cancelled) {
        setGuestSession(saved);
      }
      if (!cancelled) setGuestBootstrapping(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [menu, needsGuestIdentify, slug]);

  const categoryScoped = menu?.priceVariantScope === 'category';

  const searchActive = Boolean(search.trim());

  const guestCategories = useMemo((): MenuCategory[] => {
    if (!menu) return [];
    return categoriesWithGuestVisibleItems(menu.categories);
  }, [menu]);

  const visibleCategories = useMemo((): MenuCategory[] => {
    if (!menu) return [];
    if (searchActive) return filterMenuCatalog(guestCategories, search, 'all') as MenuCategory[];
    if (menu.copy.guestBrowse) {
      return filterMenuCatalog(guestCategories, search, categoryId) as MenuCategory[];
    }
    if (menuCategoryPill === 'featured') return [];
    if (menuCategoryPill !== 'all') {
      const row = guestCategories.find((c) => c.id === menuCategoryPill);
      return row ? [row] : [];
    }
    return guestCategories;
  }, [menu, guestCategories, search, categoryId, menuCategoryPill, searchActive]);

  const featuredItems = useMemo(() => {
    if (!menu) return [];
    const rows: {
      item: PublicMenu['categories'][number]['items'][number];
      category: PublicMenu['categories'][number];
    }[] = [];
    for (const category of guestCategories) {
      for (const item of category.items) {
        if (item.isFeatured) rows.push({ item, category });
      }
    }
    return rows;
  }, [menu, guestCategories]);

  const featuredTabLabel = menu?.copy.featuredTabLabel ?? "Today's Special";
  const comboTabLabel = menu?.copy.comboTabLabel ?? 'Combos';

  const menuCombos = useMemo(() => {
    if (!menu?.combos) return [];
    return menu.combos.filter((combo) => combo.isAvailable);
  }, [menu]);
  const unavailableSectionLabel = menu?.copy.unavailableSectionLabel ?? 'Not available';
  const unavailableItemLabel = menu?.copy.unavailableItemLabel ?? 'Not available';
  const unavailableCategories = menu?.unavailableCategories ?? [];
  const cartEnabled = Boolean(menu?.menuCartEnabled);
  const guestLayout: CatalogGuestLayout = menu?.catalogGuestLayout ?? 'list';
  const itemListClass =
    guestLayout === 'tile' ? 'mt-2 grid grid-cols-2 gap-2' : 'mt-3 space-y-3';
  const restaurantMenu = Boolean(menu && !menu.copy.guestBrowse);
  const promoAllBrowse = guestPromoAllBrowse({
    searchActive,
    pill: menuCategoryPill,
    guestBrowse: Boolean(menu?.copy.guestBrowse),
    categoryId,
  });
  const showCombosBlock = showGuestCombosBlock(menuCombos.length, menuCategoryPill, searchActive);
  const showFeatured = showGuestFeaturedBlock(
    featuredItems.length,
    menuCategoryPill,
    searchActive,
    promoAllBrowse,
  );

  function renderAddToCart(
    item: PublicMenu['categories'][number]['items'][number],
    category: PublicMenu['categories'][number],
  ) {
    if (!cartEnabled || !menu) return null;
    const variants = itemPriceVariants(item, category.priceVariants ?? [], categoryScoped ?? false);
    return (
      <MenuAddToCart
        compact={guestLayout === 'tile'}
        layout={guestLayout === 'tile' ? 'tile' : 'stack'}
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

  if (planBlock) {
    return <GuestPlanBlocked reason={planBlock} detail={error} />;
  }

  if (!menu && !error) {
    return <div className="flex min-h-dvh items-center justify-center text-sm text-muted">Loading…</div>;
  }

  if (!menu) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-4 text-center">
        <BrandMark className="h-8" />
        <p className="mt-6 text-sm text-red-700">{error}</p>
      </div>
    );
  }

  if (needsGuestIdentify && guestBootstrapping) {
    return <div className="flex min-h-dvh items-center justify-center text-sm text-muted">Loading…</div>;
  }

  if (needsGuestIdentify && !guestSession) {
    return (
      <MenuStoreGuestGate
        slug={slug}
        locationName={menu.locationName}
        revisitCode={menu.revisitCode ?? null}
        customerNameMode={menu.revisitCustomerNameMode ?? null}
        onUnlocked={(session, revisit) => {
          setGuestSession(session);
          setRevisitData(revisit);
        }}
      />
    );
  }

  return (
    <div className={`min-h-dvh bg-paper ${cartEnabled ? 'pb-24' : 'pb-12'}`}>
      <header className="relative flex justify-center border-b border-line/80 bg-white px-4 py-4">
        <BrandMark className="h-7 opacity-80" />
      </header>

      <MenuCatalogBanner
        pageTitle={menu.copy.pageTitle}
        locationName={menu.locationName}
        address={menu.address}
        phone={menu.phone}
        bannerImageUrl={menu.catalogBannerUrl}
      />

      {restaurantMenu ? (
        <div className="sticky top-0 z-20 border-b border-line/80 bg-paper/95 backdrop-blur-sm">
          <div className="mx-auto max-w-lg space-y-2 px-4 py-2">
            <MenuCatalogSearch
              value={search}
              onChange={setSearch}
              placeholder={`Search ${menu.copy.pageTitle.toLowerCase()}…`}
            />
            {guestCategories.length > 0 && !searchActive ? (
              <MenuCatalogCategoryPills
                categories={guestCategories}
                active={menuCategoryPill}
                featuredTabLabel={featuredTabLabel}
                showFeaturedPill={featuredItems.length > 0}
                comboTabLabel={comboTabLabel}
                showComboPill={menuCombos.length > 0}
                onChange={setMenuCategoryPill}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      <main className="mx-auto max-w-lg px-4 pt-4">
        {revisitData && menu.quickRevisitPath ? (
          <div className="mb-6">
            <MenuGuestRevisitCard revisitPath={menu.quickRevisitPath} data={revisitData} />
          </div>
        ) : null}

        {menu.copy.guestBrowse ? (
          <MenuCatalogBrowseToolbar
            search={search}
            categoryId={categoryId}
            categories={guestCategories}
            onSearchChange={setSearch}
            onCategoryChange={setCategoryId}
          />
        ) : null}

        <div className={`space-y-8 ${restaurantMenu ? 'mt-4' : 'mt-8'}`}>
          {showCombosBlock ? (
            <MenuGuestCombosList
              combos={menuCombos}
              title={comboTabLabel}
              slug={slug}
              cartEnabled={cartEnabled}
              layout={guestLayout}
              revision={cartRevision}
              imagePlaceholder={menu.imagePlaceholder ?? 'retail'}
              onCartBump={() => bumpMenuCartRevision(setCartRevision)}
            />
          ) : null}

          {showFeatured ? (
            <section>
              <h2 className="flex items-center gap-2 border-b border-line pb-2 text-lg font-bold">
                <Star className="h-5 w-5 text-brand" aria-hidden />
                {featuredTabLabel}
              </h2>
              <ul className={guestLayout === 'tile' ? featuredTileScrollerClass : itemListClass}>
                {featuredItems.map(({ item, category }) => (
                  <li key={item.id} className={guestLayout === 'tile' ? featuredTileCardClass : undefined}>
                    <MenuCatalogItem
                      layout={guestLayout}
                      item={item}
                      category={category}
                      showVegBadge={menu.copy.showVegBadge}
                      imagePlaceholder={menu.imagePlaceholder ?? 'retail'}
                      categoryScoped={categoryScoped ?? false}
                      featured
                      cartEnabled={cartEnabled}
                      cartSlot={renderAddToCart(item, category)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {visibleCategories.map((category) => (
            <section key={category.id}>
              <h2 className="border-b border-line pb-2 text-lg font-bold">{category.name}</h2>
              <ul className={itemListClass}>
                {category.items.map((item) => (
                  <li key={item.id}>
                    <MenuCatalogItem
                      layout={guestLayout}
                      item={item}
                      category={category}
                      showVegBadge={menu.copy.showVegBadge}
                      imagePlaceholder={menu.imagePlaceholder ?? 'retail'}
                      categoryScoped={categoryScoped ?? false}
                      cartEnabled={cartEnabled}
                      cartSlot={renderAddToCart(item, category)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {!searchActive &&
          unavailableCategories.reduce((n, c) => n + c.items.length, 0) > 0 ? (
            <MenuGuestUnavailableSection
              title={unavailableSectionLabel}
              categories={unavailableCategories}
              layout={guestLayout}
              listClass={itemListClass}
              showCategoryHeadings
              renderItem={(category, item) => (
                <MenuCatalogItem
                  layout={guestLayout}
                  item={item as MenuCategory['items'][number]}
                  category={category as MenuCategory}
                  showVegBadge={menu.copy.showVegBadge}
                  imagePlaceholder={menu.imagePlaceholder ?? 'retail'}
                  categoryScoped={categoryScoped ?? false}
                  unavailable
                  unavailableLabel={unavailableItemLabel}
                />
              )}
            />
          ) : null}
        </div>

        {visibleCategories.length === 0 &&
        !showFeatured &&
        !showCombosBlock &&
        unavailableCategories.length === 0 ? (
          <p className="mt-8 text-center text-sm text-muted">
            {searchActive ||
            (menu.copy.guestBrowse && categoryId !== 'all') ||
            (restaurantMenu && menuCategoryPill === 'featured' && featuredItems.length === 0) ||
            (restaurantMenu && menuCategoryPill === 'combos' && menuCombos.length === 0)
              ? 'No products match your search.'
              : restaurantMenu && menuCategoryPill === 'featured'
                ? 'Nothing featured right now.'
                : restaurantMenu && menuCategoryPill === 'combos'
                  ? 'No combos right now.'
                  : 'Nothing listed yet — check back soon.'}
          </p>
        ) : null}
      </main>

      {cartEnabled ? (
        <MenuGuestCartBar
          slug={slug}
          locationName={menu.locationName}
          phone={menu.phone}
          guestMobile={guestSession?.mobile}
          revision={cartRevision}
        />
      ) : null}
    </div>
  );
}
