import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, CircleCheck, Clock, Eye, Layers, MapPin, Package, QrCode, Repeat, Settings2, Share2, ShoppingCart, Star, Store, Upload, Utensils, X,
  type LucideIcon,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLocationContext } from '../lib/location-context';
import { catalogBundlesTabIsCombos, catalogBundlesTabLabel } from '../lib/catalog-bundles-tab';
import { countLabel, formatCount, normalizeCatalogCopy } from '../lib/catalog-copy';
import type { CatalogGuestLayout } from '../lib/catalog-guest-layout';
import type { MenuHours } from '../lib/location-hours';
import type { MenuCombo } from '../lib/menu-combos';
import type { MenuItemExtra, PricedMenuItem, PriceVariant } from '../lib/menu-pricing';
import { isProductAccessLive, type ProductAccessLike } from '../lib/product-access';
import type { MenuImagePlaceholder } from '../components/menu/MenuItemImageCarousel';
import { PageHeader } from '../components/PageHeader';
import { Alert, Button, ConfirmDialog, EmptyState, ErrorState, IconButton, LoadingState, SplitLayout, StatTile, Tabs, useIsMobile } from '../components/ui';
import { CatalogActionMenu, type CatalogMenuAction } from '../components/quickcommerce/CatalogActionMenu';
import { CatalogAvailability } from '../components/quickcommerce/CatalogAvailability';
import { CatalogBulkImport } from '../components/quickcommerce/CatalogBulkImport';
import { CatalogCategories, CategoryDialog, categoriesSummary, type CategoryChange } from '../components/quickcommerce/CatalogCategories';
import { CatalogItems } from '../components/quickcommerce/CatalogItems';
import { CatalogPreview, CatalogPublishing, MobilePreview } from '../components/quickcommerce/CatalogPreview';
import { CatalogSpecials } from '../components/quickcommerce/CatalogSpecials';
import { CommerceSectionSwitch } from '../components/quickcommerce/CommerceSectionSwitch';
import { QuickCommerceCombosPanel } from '../components/quickcommerce/QuickCommerceCombosPanel';
import { QuickCommerceOnboarding } from '../components/quickcommerce/QuickCommerceOnboarding';
import { QuickCommerceOrdersPanel } from '../components/quickcommerce/QuickCommerceOrdersPanel';
import { card, errorText, HeaderSlot } from '../components/quickcommerce/catalog-ui';

export type MenuItem = PricedMenuItem & {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  sortOrder: number;
  imageUrl?: string | null;
  imageUrls?: string[];
  isNonVeg: boolean;
  isAvailable: boolean;
  isFeatured?: boolean;
  isCombo?: boolean;
  extras?: MenuItemExtra[];
};

export type MenuCategory = {
  id: string;
  name: string;
  sortOrder: number;
  itemCount: number;
  priceVariants: PriceVariant[];
  items: MenuItem[];
};

export type Hub = {
  locationId: string;
  locationName: string;
  canManage: boolean;
  complete: boolean;
  counts: { total: number; featured: number; unavailable: number; combos: number; newOrders: number };
  slug: string;
  address?: string | null;
  phone?: string | null;
  hours?: MenuHours;
  businessCategory: string | null;
  businessSubcategories: string[];
  needsOnboarding: boolean;
  onboardingOptions: { id: string; emoji: string; title: string; subtitle: string }[];
  publicPath: string;
  publicUrl: string;
  menuAccess: ProductAccessLike;
  copy: {
    productName: string;
    moduleSubtitle: string;
    pageTitle: string;
    categoryLabel: string;
    categoryLabelPlural: string;
    itemLabel: string;
    itemLabelPlural: string;
    addCategory: string;
    addItem: string;
    emptyHint: string;
    unavailableItem?: string;
    showVegBadge: boolean;
    guestBrowse?: boolean;
    tabs: { id: string; label: string; enabled: boolean }[];
  };
  priceVariantScope: 'category' | 'product';
  imagePlaceholder: MenuImagePlaceholder;
  catalogBannerUrl?: string | null;
  menuCartEnabled?: boolean;
  catalogGuestLayout?: CatalogGuestLayout | null;
  effectiveCatalogGuestLayout?: CatalogGuestLayout;
  categories: MenuCategory[];
  combos: MenuCombo[];
  unresolvedCombos: { id: string; name: string; reason: string }[];
};

const TAB_ICONS: Record<string, LucideIcon> = { primary: Utensils, bundles: Layers, featured: Star, orders: ShoppingCart, unavailable: Clock, qr: QrCode };
const frame = 'flex min-w-0 flex-col md:gap-6';

/** A closing dialog owns the current history entry and is about to step back, so navigate after that. */
function afterDialog(go: () => void) {
  if (history.state?.catalogueDialog) window.addEventListener('popstate', () => setTimeout(go), { once: true });
  else go();
}

export function QuickMenuPage() {
  const { selected, loading, loadFailed } = useLocationContext();
  if (!selected) {
    return (
      <div className={frame}>
        <PageHeader title="QuickPick" mobileTitle="Catalogue" />
        {loading ? <div className={card}><LoadingState label="Loading locations" /></div>
          : loadFailed ? <div className={card}><ErrorState title="Your locations didn’t load" onRetry={() => window.location.reload()} /></div>
          : <EmptyState icon={<MapPin />} title="Set up your first catalogue" description="Add a business location to get started."
            action={<Link to="/app/businesses" className="ui-btn ui-btn-primary">Add a location</Link>} />}
      </div>
    );
  }
  // Never retain another location's editors, requests, selections or preview.
  return <Workspace key={selected.id} locationId={selected.id} />;
}

function Workspace({ locationId }: { locationId: string }) {
  const mobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [hub, setHub] = useState<Hub>();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [change, setChange] = useState<CategoryChange>();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const sequence = useRef(0);
  const base = `/api/locations/${locationId}/quickmenu`;

  const refresh = useCallback(async (success?: string, warning?: string) => {
    const request = ++sequence.current;
    setError(warning ?? null);
    if (success) setMessage(success);
    try {
      const data = await api<Hub>(`${base}/workspace`);
      if (request !== sequence.current) return;
      setHub({ ...data, copy: normalizeCatalogCopy(data.copy) });
      setCategoryId((id) => (data.categories.some((c) => c.id === id) ? id : ''));
    } catch (err) {
      if (request !== sequence.current) return;
      if (err instanceof ApiError && [401, 403, 404].includes(err.status)) setHub(undefined);
      setError(errorText(err, 'Check your connection and try again.'));
    }
  }, [base]);

  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 0);
    return () => { clearTimeout(timer); sequence.current++; };
  }, [refresh]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  const query = params.get('q') ?? '';
  const { key: visit } = useLocation();
  useEffect(() => { if (query) setCategoryId(''); }, [query, visit]);

  const tabs = hub?.copy.tabs.filter((t) => t.enabled && (hub.canManage || !['import', 'orders'].includes(t.id))) ?? [];
  const combos = catalogBundlesTabIsCombos(tabs);
  const categoriesTab = !combos && tabs.some((t) => t.id === 'bundles');
  const requested = params.get('tab');
  const tab = requested === 'categories' ? (categoriesTab ? 'bundles' : 'categories')
    : requested === 'bundles' && !combos ? (categoriesTab ? 'bundles' : 'categories')
    : tabs.find((t) => t.id === requested)?.id ?? 'primary';

  /** Runs `go` now, or after confirming that unsaved edits may be dropped. */
  const guard = (go: () => void) => (dirty ? setLeaving(() => go) : go());

  function navigateTab(next: string, category = '') {
    setChanging(false);
    setPreviewOpen(false);
    setCategoryId(category);
    const updated = new URLSearchParams(params);
    updated.set('tab', next);
    updated.delete('q');
    afterDialog(() => setParams(updated));
    window.scrollTo(0, 0);
  }

  async function completeOnboarding(primary: string, also: string[]) {
    if (!hub?.canManage || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api(`${base}/setup?compact=1`, { method: 'POST', body: { businessCategory: primary, businessSubcategories: also } });
      await refresh(changing ? 'Business type updated' : 'QuickPick is ready');
      navigateTab('primary');
    } catch (err) {
      setError(errorText(err, 'Setup failed. Please retry.'));
    } finally {
      setBusy(false);
    }
  }

  if (!hub) {
    return (
      <div className={frame}>
        <PageHeader title="QuickPick" mobileTitle="Catalogue" actions={<CommerceSectionSwitch />} />
        <div className={card}>{error ? <ErrorState title="QuickPick didn’t load" description={error} onRetry={() => void refresh()} /> : <LoadingState label="Loading QuickPick" rows={5} />}</div>
      </div>
    );
  }

  const { copy, counts, canManage } = hub;
  const notice = error && (
    <Alert variant="error">
      <div className="flex flex-wrap items-center justify-between gap-2">{error}
        <Button size="sm" variant="secondary" onClick={() => void refresh()}>Try again</Button></div>
    </Alert>
  );
  const toast = message && (
    <div role="status" className="fixed inset-x-4 bottom-40 z-40 mx-auto flex w-fit max-w-[90vw] items-center gap-2 rounded-xl bg-ink py-1 pr-1 pl-4 text-sm text-white shadow-(--shadow-menu-and-sheet) md:bottom-6">
      <CircleCheck size={16} aria-hidden />{message}
      <button type="button" aria-label="Dismiss message" onClick={() => setMessage(null)} className="grid size-11 place-items-center rounded-lg hover:bg-white/10 md:size-8"><X size={16} aria-hidden /></button>
    </div>
  );

  if (hub.needsOnboarding || changing) {
    return (
      <div className={frame}>
        <PageHeader title="QuickPick" mobileTitle="Catalogue" actions={<CommerceSectionSwitch />} onBack={changing ? () => setChanging(false) : undefined} />
        <div className="flex flex-col gap-3">
          {notice}
          {canManage ? (
            <QuickCommerceOnboarding key={changing ? 'change' : 'setup'} options={hub.onboardingOptions} busy={busy}
              initialPrimary={hub.businessCategory} initialAlso={hub.businessSubcategories}
              title={changing ? 'Change business type' : undefined}
              subtitle={changing ? 'Your items stay in the catalogue. Pricing and available sections depend on the new type.' : undefined}
              onCancel={changing ? () => setChanging(false) : undefined} onComplete={completeOnboarding} />
          ) : <EmptyState icon={<Store />} title="QuickPick isn’t set up" description="Ask a manager to set up QuickPick for this location." />}
        </div>
      </div>
    );
  }

  const unlocked = isProductAccessLive(hub.menuAccess);
  const featured = tabs.find((t) => t.id === 'featured');
  const orders = tabs.some((t) => t.id === 'orders');
  const hasQr = tabs.some((t) => t.id === 'qr');
  const canImport = canManage && tabs.some((t) => t.id === 'import');
  const bundleLabel = catalogBundlesTabLabel(tabs);
  const isMenu = copy.productName === 'Menu';
  const place = copy.productName.toLowerCase();
  const businessType = hub.onboardingOptions.find((o) => o.id === hub.businessCategory)?.title;
  const openPreview = () => guard(() => { setPreviewOpen(true); window.scrollTo(0, 0); });

  if (mobile && previewOpen) return <MobilePreview hub={hub} tab={tab} categoryId={categoryId} onClose={() => setPreviewOpen(false)} />;

  const summary = [
    { id: 'primary', icon: Package, tone: 'blue' as const, label: isMenu ? 'Menu items' : copy.itemLabelPlural, count: counts.total },
    ...(combos ? [{ id: 'bundles', icon: Layers, tone: 'green' as const, label: bundleLabel, count: counts.combos }] : []),
    ...(featured ? [{ id: 'featured', icon: Star, tone: 'amber' as const, label: featured.label, count: counts.featured }] : []),
    ...(orders ? [{ id: 'orders', icon: ShoppingCart, tone: 'purple' as const, label: 'New orders', count: counts.newOrders }] : []),
  ];
  const tabItems = tabs.filter((t) => t.id !== 'import' && !(mobile && t.id === 'qr')).map((t) => {
    const Icon = t.id === 'primary' && !copy.showVegBadge ? Package : TAB_ICONS[t.id] ?? Package;
    return { id: t.id, icon: <Icon />, label: t.id === 'unavailable' ? 'Availability' : mobile && t.id === 'featured' && /special/i.test(t.label) ? 'Special' : t.label };
  });
  const tabBar = <Tabs attached={mobile} aria-label="QuickPick sections" items={tabItems} value={tab} onChange={(next) => next !== tab && guard(() => navigateTab(next))} />;

  const more: CatalogMenuAction[] = [
    ...(mobile && canImport ? [{ label: 'Import', icon: <Upload aria-hidden />, onClick: () => navigateTab('import') }] : []),
    ...(mobile && !categoriesTab ? [{ label: `${canManage ? 'Manage' : 'View'} ${copy.categoryLabelPlural.toLowerCase()}`, icon: <Layers aria-hidden />, onClick: () => navigateTab('categories') }] : []),
    ...(mobile ? [{ label: 'Quick Revisit', icon: <Repeat aria-hidden />, onClick: () => afterDialog(() => navigate('/app/quickcommerce/revisit')) }] : []),
    ...(canManage ? [{ label: 'Change catalogue type', icon: <Settings2 aria-hidden />, onClick: () => guard(() => setChanging(true)) }] : []),
  ];
  const moreMenu = more.length > 0 && <CatalogActionMenu ariaLabel="More catalogue options" title={businessType ?? 'More'} actions={more} />;
  const slotNode = <span ref={setSlot} className="contents" />;

  const banners = <>
    {notice}
    {!canManage && <Alert>View only. A manager can change this catalogue.</Alert>}
    {!unlocked && tab !== 'qr' && <Alert variant="warning">Guest {place} locked. <Link to="/app/subscription" className="font-semibold underline">Activate QuickPick to publish</Link></Alert>}
  </>;
  const categories = <CatalogCategories hub={hub} onChange={setChange} onSelect={(id) => navigateTab('primary', id)} />;
  const publishing = <CatalogPublishing hub={hub} refresh={refresh} onPreview={openPreview} />;
  const overlays = <>
    {toast}
    {change && canManage && <CategoryDialog hub={hub} change={change} onClose={() => setChange(undefined)} onSaved={(text, id, warning) => {
      if (change.kind === 'delete' && change.category.id === categoryId) setCategoryId('');
      setChange(undefined);
      if (id && tab === 'primary') setCategoryId(id);
      void (warning ? refresh(undefined, text) : refresh(text));
    }} />}
    <ConfirmDialog open={Boolean(leaving)} title="Leave without saving?" confirmLabel="Leave" cancelLabel="Keep editing"
      onClose={() => setLeaving(null)} onConfirm={() => { const go = leaving; setLeaving(null); setDirty(false); go?.(); }}>
      Your availability changes haven’t been saved.
    </ConfirmDialog>
  </>;

  // Focused screens sit outside the tabbed layout.
  const focused = tab === 'categories' ? { title: copy.categoryLabelPlural, description: categoriesSummary(hub), body: categories }
    : tab === 'import' ? { title: `Import ${copy.itemLabelPlural.toLowerCase()}`, description: undefined, body: <CatalogBulkImport hub={hub} refresh={refresh} /> }
    : mobile && tab === 'qr' ? { title: `Share ${place}`, description: undefined, body: publishing }
    : null;
  if (focused) {
    return (
      <HeaderSlot.Provider value={slot}>
        <div className={frame} data-hide-nav={mobile || undefined}>
          <PageHeader icon={<Layers />} title={focused.title} description={focused.description} mobileSubtitle={focused.description}
            onBack={() => navigateTab('primary')}
            actions={<><Button variant="secondary" onClick={() => navigateTab('primary')}><ArrowLeft aria-hidden />Back to {place}</Button>{slotNode}</>} />
          <div className="flex min-w-0 flex-col gap-3 md:gap-4">{banners}{focused.body}</div>
          {overlays}
        </div>
      </HeaderSlot.Provider>
    );
  }

  const content = <>
    {banners}
    {tab === 'primary' && (
      <CatalogItems hub={hub} categoryId={categoryId} initialQuery={query.slice(0, 120)} visit={visit} onCategory={setCategoryId}
        onImport={() => navigateTab('import')} onCreateCategory={() => setChange({ kind: 'create' })}
        onManageCategories={() => navigateTab(categoriesTab ? 'bundles' : 'categories')}
        onDeleteCategory={(category) => setChange({ kind: 'delete', category })}
        onWarning={(text) => void refresh(undefined, text)} refresh={refresh} />
    )}
    {tab === 'bundles' && (combos ? <QuickCommerceCombosPanel hub={hub} bundleTabLabel={bundleLabel} refresh={refresh} /> : categories)}
    {tab === 'featured' && featured && <CatalogSpecials hub={hub} label={featured.label} refresh={refresh} />}
    {tab === 'orders' && <QuickCommerceOrdersPanel hub={hub} refresh={refresh} onNavigate={(next) => navigateTab(next)} />}
    {tab === 'unavailable' && <CatalogAvailability hub={hub} refresh={refresh} onDirty={setDirty} />}
    {tab === 'qr' && publishing}
  </>;

  return (
    <HeaderSlot.Provider value={slot}>
      <div className={frame}>
        <PageHeader title="QuickPick" mobileTitle="Catalogue"
          description={isMenu && combos && featured ? 'Your menu, combos and today’s special' : copy.moduleSubtitle || `Manage your ${place}`}
          mobileSubtitle={tab === 'primary' ? countLabel(counts.total, copy.itemLabel, copy.itemLabelPlural) : undefined}
          mobileActions={<>
            <IconButton variant="ghost" aria-label={`Preview guest ${place}`} onClick={openPreview}><Eye aria-hidden /></IconButton>
            {hasQr && <IconButton variant="ghost" aria-label={`Share ${place}`} onClick={() => guard(() => navigateTab('qr'))}><Share2 aria-hidden /></IconButton>}
            {tab === 'primary' && moreMenu}
          </>}
          actions={<>{moreMenu}<CommerceSectionSwitch />{slotNode}</>} />
        {mobile ? <>{tabBar}<div className="flex min-w-0 flex-col gap-3">{content}</div></> : (
          <SplitLayout wide aside={(unlocked || tab !== 'qr') && <CatalogPreview hub={hub} tab={tab} categoryId={categoryId} />}>
            <div className="flex flex-wrap gap-2">
              {summary.map(({ id, label, icon: Icon, count, tone }) => (
                <StatTile key={id} className="flex-[1_1_150px]" tone={tone} icon={<Icon />} value={formatCount(count)} label={label} />
              ))}
            </div>
            {tabBar}
            {content}
          </SplitLayout>
        )}
        {overlays}
      </div>
    </HeaderSlot.Provider>
  );
}
