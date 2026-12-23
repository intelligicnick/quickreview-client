import { useEffect, useMemo, useState } from 'react';
import { isSnapshotEqual, snapshotJson } from '../lib/form-snapshot';
import { Link } from 'react-router-dom';
import { GripVertical, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { CommerceSectionSwitch } from '../components/quickcommerce/CommerceSectionSwitch';
import type { MenuImagePlaceholder } from '../components/menu/MenuItemImageCarousel';
import { MenuGuestPreview } from '../components/menu/MenuGuestPreview';
import { MenuItemPhotoUpload } from '../components/quickcommerce/MenuItemPhotoUpload';
import { CatalogCategoryPills } from '../components/quickcommerce/CatalogCategoryPills';
import { CatalogActionMenu } from '../components/quickcommerce/CatalogActionMenu';
import { CatalogAddItemForm } from '../components/quickcommerce/CatalogAddItemForm';
import { CatalogItemCard } from '../components/quickcommerce/CatalogItemCard';
import { CatalogWorkspaceTabs } from '../components/quickcommerce/CatalogWorkspaceTabs';
import { CategoryPriceVariantsEditor } from '../components/quickcommerce/CategoryPriceVariantsEditor';
import { ItemPriceVariantsEditor } from '../components/quickcommerce/ItemPriceVariantsEditor';
import { MenuItemPriceInputs } from '../components/quickcommerce/MenuItemPriceInputs';
import { CatalogBulkImport } from '../components/quickcommerce/CatalogBulkImport';
import { CatalogBannerUpload } from '../components/quickcommerce/CatalogBannerUpload';
import { CatalogOffersSection } from '../components/quickcommerce/CatalogOffersSection';
import { QuickCommerceOnboarding } from '../components/quickcommerce/QuickCommerceOnboarding';
import { QuickCommerceCartSettings } from '../components/quickcommerce/QuickCommerceCartSettings';
import { QuickCommerceCatalogLayoutSettings } from '../components/quickcommerce/QuickCommerceCatalogLayoutSettings';
import { QuickCommerceOrdersPanel } from '../components/quickcommerce/QuickCommerceOrdersPanel';
import { QuickCommerceCombosPanel } from '../components/quickcommerce/QuickCommerceCombosPanel';
import type { MenuCombo } from '../lib/menu-combos';
import type { CatalogGuestLayout } from '../lib/catalog-guest-layout';
import { QrProductCard } from '../components/QrProductCard';
import { productStatusLabel } from '../lib/location-workspace';
import { api, ApiError } from '../lib/api';
import { fetchMenuOrders } from '../lib/menu-orders';
import { isProductAccessLive, productAccessGateReason } from '../lib/product-access';
import { useLocationContext } from '../lib/location-context';
import { dragIdFromDataTransfer, reorderById } from '../lib/reorder';
import {
  formatMenuItemPrice,
  itemPriceOptionsFromDraft,
  itemPriceVariants,
  menuItemVariantRows,
  parsePriceInput,
  type PriceVariant,
  type ProductOptionDraft,
  variantPricesFromDraft,
} from '../lib/menu-pricing';
import {
  catalogBundlesTabIsCombos,
  catalogBundlesTabLabel,
} from '../lib/catalog-bundles-tab';

type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  priceInr: number | null;
  imageUrl?: string | null;
  imageUrls?: string[];
  isNonVeg: boolean;
  isAvailable: boolean;
  isFeatured?: boolean;
  isCombo?: boolean;
  isMultiPriced?: boolean;
  displayPriceInr?: number | null;
  variantPrices?: { variantId: string; priceInr: number }[];
  priceVariants?: PriceVariant[];
};

type MenuCategory = {
  id: string;
  name: string;
  priceVariants: PriceVariant[];
  items: MenuItem[];
};

type ItemDraft = {
  name: string;
  description: string;
  price: string;
  isNonVeg: boolean;
  variantPrices: Record<string, string>;
  productOptions: ProductOptionDraft[];
};

const ITEM_DESCRIPTION_HINT =
  'Optional. Blank lines = new paragraph; lines starting with - or 1. become lists.';

function emptyItemDraft(): ItemDraft {
  return { name: '', description: '', price: '', isNonVeg: false, variantPrices: {}, productOptions: [] };
}

function descriptionPayload(description: string): string | null {
  const trimmed = description.trim();
  return trimmed.length > 0 ? trimmed : null;
}

type CatalogTab = { id: string; label: string; enabled: boolean };

type MenuCopy = {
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
  showVegBadge: boolean;
  guestBrowse?: boolean;
  tabs: CatalogTab[];
};

type Hub = {
  slug: string;
  address?: string | null;
  phone?: string | null;
  menuMode: string;
  businessCategory: string | null;
  businessSubcategories: string[];
  needsOnboarding: boolean;
  onboardingOptions: { id: string; emoji: string; title: string; subtitle: string }[];
  publicPath: string;
  publicUrl: string;
  menuUnlocked: boolean;
  menuAccess: { unlocked: boolean; status: string; endDate?: string | null };
  copy: MenuCopy;
  priceVariantScope: 'category' | 'product';
  imagePlaceholder: MenuImagePlaceholder;
  catalogBannerUrl?: string | null;
  menuCartEnabled?: boolean;
  catalogGuestLayout?: CatalogGuestLayout | null;
  effectiveCatalogGuestLayout?: CatalogGuestLayout;
  categories: MenuCategory[];
  combos?: MenuCombo[];
};

function categoryLabel(
  options: Hub['onboardingOptions'],
  id: string | null | undefined,
): { emoji: string; title: string } | null {
  if (!id) return null;
  const row = options.find((o) => o.id === id);
  return row ? { emoji: row.emoji, title: row.title } : { emoji: '📦', title: id };
}

export function QuickMenuPage() {
  const { selected } = useLocationContext();
  const [hub, setHub] = useState<Hub | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [itemDrafts, setItemDrafts] = useState<Record<string, ItemDraft>>({});
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<ItemDraft>(emptyItemDraft());
  const [editSnapshot, setEditSnapshot] = useState('');
  const [workspaceTab, setWorkspaceTab] = useState('primary');
  const [newOrderCount, setNewOrderCount] = useState(0);
  const [changingCategory, setChangingCategory] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | 'all'>('all');
  const [showAddCategoryField, setShowAddCategoryField] = useState(false);
  const [itemDragOverId, setItemDragOverId] = useState<string | null>(null);
  const [bundleCategoryDragOverId, setBundleCategoryDragOverId] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) {
      setHub(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const data = await api<Hub>(`/api/locations/${selected.id}/quickmenu`);
        if (!cancelled) {
          setHub(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load Quick Commerce');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selected]);

  useEffect(() => {
    if (!hub?.categories.length) {
      setSelectedCategoryId('all');
      return;
    }
    if (
      selectedCategoryId !== 'all' &&
      !hub.categories.some((c) => c.id === selectedCategoryId)
    ) {
      setSelectedCategoryId('all');
    }
  }, [hub?.categories, selectedCategoryId]);

  const unavailableCount = useMemo(() => {
    if (!hub) return 0;
    return hub.categories.reduce(
      (n, cat) => n + cat.items.filter((item) => !item.isAvailable).length,
      0,
    );
  }, [hub]);

  const featuredCount = useMemo(() => {
    if (!hub) return 0;
    return hub.categories.reduce(
      (n, cat) => n + cat.items.filter((item) => item.isFeatured).length,
      0,
    );
  }, [hub]);

  const comboCount = hub?.combos?.length ?? 0;

  const bundlesIsCombos = catalogBundlesTabIsCombos(hub?.copy?.tabs);
  const bundlesTabLabel = catalogBundlesTabLabel(hub?.copy?.tabs);

  const workspaceTabs = useMemo(() => {
    const tabs = hub?.copy?.tabs;
    if (!tabs) return [];
    return tabs.map((tab) => {
      if (tab.id === 'unavailable') return { ...tab, label: `${tab.label} (${unavailableCount})` };
      if (tab.id === 'featured') return { ...tab, label: `${tab.label} (${featuredCount})` };
      if (tab.id === 'orders' && newOrderCount > 0) {
        return { ...tab, label: `${tab.label} (${newOrderCount})` };
      }
      if (tab.id === 'bundles' && bundlesIsCombos && comboCount > 0) {
        return { ...tab, label: `${tab.label} (${comboCount})` };
      }
      return tab;
    });
  }, [hub?.copy?.tabs, unavailableCount, featuredCount, newOrderCount, bundlesIsCombos, comboCount]);

  useEffect(() => {
    if (!selected?.id || !hub?.menuCartEnabled) {
      setNewOrderCount(0);
      return;
    }
    let cancelled = false;
    void fetchMenuOrders(selected.id).then((rows) => {
      if (cancelled) return;
      setNewOrderCount(rows.filter((o) => o.status === 'new').length);
    });
    return () => {
      cancelled = true;
    };
  }, [selected?.id, hub?.menuCartEnabled, workspaceTab]);

  async function reload() {
    if (!selected) return;
    const data = await api<Hub>(`/api/locations/${selected.id}/quickmenu`);
    setHub(data);
  }

  async function saveSlug(slug: string) {
    if (!selected || !hub) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api<Hub>(`/api/locations/${selected.id}/quickmenu`, {
        method: 'PATCH',
        body: { slug },
      });
      setHub(data);
      setMessage('Link updated');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function completeOnboarding(primary: string, also: string[]) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api<Hub>(`/api/locations/${selected.id}/quickmenu/setup`, {
        method: 'POST',
        body: { businessCategory: primary, businessSubcategories: also },
      });
      setHub(data);
      setWorkspaceTab('primary');
      setChangingCategory(false);
      setMessage(changingCategory ? 'Business type updated' : 'QuickCommerce is ready');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Setup failed');
    } finally {
      setBusy(false);
    }
  }

  async function addCategory() {
    if (!selected || !newCategory.trim()) return;
    try {
      await api(`/api/locations/${selected.id}/quickmenu/categories`, {
        method: 'POST',
        body: { name: newCategory.trim() },
      });
      setNewCategory('');
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add category');
    }
  }

  async function saveCategoryVariants(
    categoryId: string,
    priceVariants: { id?: string; name: string }[],
  ) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/locations/${selected.id}/quickmenu/categories/${categoryId}`, {
        method: 'PATCH',
        body: { priceVariants },
      });
      await reload();
      setMessage('Sizes updated');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save sizes');
    } finally {
      setBusy(false);
    }
  }

  async function removeCategory(categoryId: string) {
    if (!selected) return;
    try {
      await api(`/api/locations/${selected.id}/quickmenu/categories/${categoryId}`, { method: 'DELETE' });
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete');
    }
  }

  async function persistCategoryOrder(ordered: MenuCategory[]) {
    if (!selected || !hub) return;
    const prev = hub.categories;
    setHub({ ...hub, categories: ordered });
    setError(null);
    try {
      const tasks: Promise<unknown>[] = [];
      for (let index = 0; index < ordered.length; index++) {
        const cat = ordered[index]!;
        const oldIndex = prev.findIndex((row) => row.id === cat.id);
        if (oldIndex === index) continue;
        tasks.push(
          api(`/api/locations/${selected.id}/quickmenu/categories/${cat.id}`, {
            method: 'PATCH',
            body: { sortOrder: index },
          }),
        );
      }
      if (tasks.length) await Promise.all(tasks);
      await reload();
    } catch (err) {
      setHub({ ...hub, categories: prev });
      setError(err instanceof ApiError ? err.message : 'Could not reorder categories');
    }
  }

  function reorderCategories(fromId: string, toId: string) {
    if (!hub) return;
    const next = reorderById(hub.categories, fromId, toId);
    if (!next) return;
    void persistCategoryOrder(next);
  }

  async function persistItemOrder(categoryId: string, ordered: MenuItem[]) {
    if (!selected || !hub) return;
    const prevCategories = hub.categories;
    setHub({
      ...hub,
      categories: hub.categories.map((cat) =>
        cat.id === categoryId ? { ...cat, items: ordered } : cat,
      ),
    });
    setError(null);
    try {
      const prevItems = prevCategories.find((c) => c.id === categoryId)?.items ?? [];
      const tasks: Promise<unknown>[] = [];
      for (let index = 0; index < ordered.length; index++) {
        const item = ordered[index]!;
        const oldIndex = prevItems.findIndex((row) => row.id === item.id);
        if (oldIndex === index) continue;
        tasks.push(
          api(`/api/locations/${selected.id}/quickmenu/items/${item.id}`, {
            method: 'PATCH',
            body: { sortOrder: index },
          }),
        );
      }
      if (tasks.length) await Promise.all(tasks);
      await reload();
    } catch (err) {
      setHub({ ...hub, categories: prevCategories });
      setError(err instanceof ApiError ? err.message : 'Could not reorder products');
    }
  }

  function reorderItems(categoryId: string, fromId: string, toId: string) {
    if (!hub) return;
    const category = hub.categories.find((c) => c.id === categoryId);
    if (!category) return;
    const next = reorderById(category.items, fromId, toId);
    if (!next) return;
    void persistItemOrder(categoryId, next);
  }

  async function addItem(categoryId: string) {
    if (!selected || !hub) return;
    const category = hub.categories.find((row) => row.id === categoryId);
    if (!category) return;
    const draft = itemDrafts[categoryId] ?? emptyItemDraft();
    if (!draft.name.trim()) return;
    const categoryScoped = hub.priceVariantScope === 'category';
    const variants = category.priceVariants ?? [];

    let body: Record<string, unknown> = {
      name: draft.name.trim(),
      description: descriptionPayload(draft.description),
      isNonVeg: draft.isNonVeg,
    };

    if (categoryScoped) {
      const variantPrices = variantPricesFromDraft(variants, draft.price, draft.variantPrices);
      if (variants.length > 0 && variantPrices === null) {
        setError('Enter a price for each size or portion');
        return;
      }
      body = {
        ...body,
        priceInr: variants.length === 0 ? parsePriceInput(draft.price) : undefined,
        variantPrices: variantPrices?.length ? variantPrices : undefined,
      };
    } else {
      const itemPriceOptions = itemPriceOptionsFromDraft(draft.productOptions, draft.price);
      if (itemPriceOptions === null) {
        setError('Enter a price for each variation');
        return;
      }
      body = {
        ...body,
        priceInr: itemPriceOptions.length === 0 ? parsePriceInput(draft.price) : undefined,
        itemPriceOptions: itemPriceOptions.length ? itemPriceOptions : undefined,
      };
    }

    try {
      await api(`/api/locations/${selected.id}/quickmenu/categories/${categoryId}/items`, {
        method: 'POST',
        body,
      });
      setItemDrafts((prev) => ({ ...prev, [categoryId]: emptyItemDraft() }));
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add item');
    }
  }

  function startEditItem(item: MenuItem, category: MenuCategory, categoryScoped: boolean) {
    setEditingItemId(item.id);
    const variants = itemPriceVariants(item, category.priceVariants ?? [], categoryScoped);
    const variantPrices: Record<string, string> = {};
    for (const row of item.variantPrices ?? []) {
      variantPrices[row.variantId] = String(row.priceInr);
    }
    const productOptions: ProductOptionDraft[] = categoryScoped
      ? []
      : (item.priceVariants ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          price: String(item.variantPrices?.find((p) => p.variantId === row.id)?.priceInr ?? ''),
        }));
    const draft: ItemDraft = {
      name: item.name,
      description: item.description ?? '',
      price: item.priceInr != null ? String(item.priceInr) : '',
      isNonVeg: item.isNonVeg,
      variantPrices,
      productOptions,
    };
    if (categoryScoped && variants.length === 1 && item.variantPrices?.[0]) {
      draft.price = String(item.variantPrices[0]!.priceInr);
    }
    setEditDraft(draft);
    setEditSnapshot(snapshotJson(draft));
  }

  const editPristine = useMemo(() => {
    if (!editSnapshot || !editingItemId) return true;
    return isSnapshotEqual(editSnapshot, snapshotJson(editDraft));
  }, [editSnapshot, editDraft, editingItemId]);

  async function saveEditItem(category: MenuCategory) {
    if (!selected || !editingItemId || !hub || editPristine) return;
    const categoryScoped = hub.priceVariantScope === 'category';
    const variants = category.priceVariants ?? [];

    let body: Record<string, unknown> = {
      name: editDraft.name.trim(),
      description: descriptionPayload(editDraft.description),
      isNonVeg: editDraft.isNonVeg,
    };

    if (categoryScoped) {
      const variantPrices = variantPricesFromDraft(variants, editDraft.price, editDraft.variantPrices);
      if (variants.length > 0 && variantPrices === null) {
        setError('Enter a price for each size or portion');
        return;
      }
      body = {
        ...body,
        priceInr: variants.length === 0 ? parsePriceInput(editDraft.price) : undefined,
        variantPrices: variantPrices?.length ? variantPrices : undefined,
      };
    } else {
      const itemPriceOptions = itemPriceOptionsFromDraft(editDraft.productOptions, editDraft.price);
      if (itemPriceOptions === null) {
        setError('Enter a price for each variation');
        return;
      }
      body = {
        ...body,
        priceInr: itemPriceOptions.length === 0 ? parsePriceInput(editDraft.price) : undefined,
        itemPriceOptions: itemPriceOptions,
      };
    }

    try {
      await api(`/api/locations/${selected.id}/quickmenu/items/${editingItemId}`, {
        method: 'PATCH',
        body,
      });
      setEditingItemId(null);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save item');
    }
  }

  async function removeItem(itemId: string) {
    if (!selected) return;
    try {
      await api(`/api/locations/${selected.id}/quickmenu/items/${itemId}`, { method: 'DELETE' });
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete item');
    }
  }

  async function toggleItemFeatured(itemId: string, next: boolean) {
    if (!selected) return;
    try {
      await api(`/api/locations/${selected.id}/quickmenu/items/${itemId}`, {
        method: 'PATCH',
        body: { isFeatured: next },
      });
      await reload();
      setMessage(next ? 'Added to offers' : 'Removed from offers');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update offer');
    }
  }

  async function toggleItemAvailable(item: MenuItem, next: boolean) {
    if (!selected) return;
    try {
      await api(`/api/locations/${selected.id}/quickmenu/items/${item.id}`, {
        method: 'PATCH',
        body: { isAvailable: next },
      });
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update item');
    }
  }

  const planGate = hub?.menuAccess ? productAccessGateReason(hub.menuAccess) : 'inactive';
  const unlocked = hub?.menuAccess ? isProductAccessLive(hub.menuAccess) : false;
  const copy = hub?.copy;
  const imagePlaceholder = hub?.imagePlaceholder ?? 'retail';
  const categoryScoped = hub?.priceVariantScope === 'category';
  const categoriesInView =
    hub == null
      ? []
      : selectedCategoryId === 'all'
        ? hub.categories
        : hub.categories.filter((c) => c.id === selectedCategoryId);
  const featuredTabLabel =
    hub?.copy?.tabs.find((t) => t.id === 'featured')?.label ?? "Today's Special";
  const comboTabLabel =
    hub?.copy?.tabs.find((t) => t.id === 'bundles')?.label ?? 'Combos';
  const previewCategoryPill =
    workspaceTab === 'bundles' && bundlesIsCombos
      ? ('combos' as const)
      : workspaceTab === 'featured'
        ? ('featured' as const)
        : selectedCategoryId;
  const guestCatalogLayout: CatalogGuestLayout = hub?.effectiveCatalogGuestLayout ?? 'list';

  const offerRows = useMemo(() => {
    if (!hub) return { featured: [], candidates: [] };
    const featured: {
      id: string;
      name: string;
      priceLabel: string;
      categoryName: string;
      imageUrls?: string[];
      imageUrl?: string | null;
    }[] = [];
    const candidates: typeof featured = [];
    for (const category of hub.categories) {
      for (const item of category.items) {
        const row = {
          id: item.id,
          name: item.name,
          priceLabel: formatMenuItemPrice(item),
          categoryName: category.name,
          imageUrls: item.imageUrls,
          imageUrl: item.imageUrl,
        };
        candidates.push(row);
        if (item.isFeatured) featured.push(row);
      }
    }
    return { featured, candidates };
  }, [hub]);

  const allCatalogEntries = useMemo(() => {
    if (!hub) return [];
    return hub.categories.flatMap((category) =>
      category.items.map((item) => ({ item, category })),
    );
  }, [hub]);

  const unavailableCatalogEntries = useMemo(() => {
    if (!hub) return [];
    return hub.categories.flatMap((category) =>
      category.items
        .filter((item) => !item.isAvailable)
        .map((item) => ({ item, category })),
    );
  }, [hub]);

  function renderCatalogItemEdit(
    category: MenuCategory,
    item: MenuItem,
    variants: MenuCategory['priceVariants'],
  ) {
    const variantList = variants ?? [];
    return (
      <div className="space-y-2 border border-line bg-white p-3 sm:p-4">
        {selected ? (
          <MenuItemPhotoUpload
            locationId={selected.id}
            itemId={item.id}
            imageUrls={item.imageUrls}
            placeholder={imagePlaceholder}
            onUpdated={reload}
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="min-w-[8rem] flex-1 rounded-lg border border-line px-2.5 py-1.5 text-sm"
            value={editDraft.name}
            onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
          />
          {categoryScoped ? (
            <MenuItemPriceInputs
              compact
              variants={variantList}
              singlePrice={editDraft.price}
              variantPrices={editDraft.variantPrices}
              onSinglePriceChange={(value) => setEditDraft((d) => ({ ...d, price: value }))}
              onVariantPriceChange={(variantId, value) =>
                setEditDraft((d) => ({
                  ...d,
                  variantPrices: { ...d.variantPrices, [variantId]: value },
                }))
              }
            />
          ) : (
            <ItemPriceVariantsEditor
              options={editDraft.productOptions}
              singlePrice={editDraft.price}
              onOptionsChange={(productOptions) => setEditDraft((d) => ({ ...d, productOptions }))}
              onSinglePriceChange={(value) => setEditDraft((d) => ({ ...d, price: value }))}
            />
          )}
        </div>
        <input
          type="text"
          placeholder="Description (optional)"
          className="w-full rounded-lg border border-line px-2.5 py-1.5 text-sm"
          value={editDraft.description}
          onChange={(e) => setEditDraft((d) => ({ ...d, description: e.target.value }))}
        />
        <p className="text-[11px] text-muted">{ITEM_DESCRIPTION_HINT}</p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={editPristine}
            onClick={() => void saveEditItem(category)}
            className="rounded-lg bg-brand px-3 py-1 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditingItemId(null)}
            className="rounded-lg border border-line px-3 py-1 text-xs font-semibold"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        breadcrumb="Sell & follow up / QuickCommerce"
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            QuickCommerce
            {copy?.productName ? (
              <button
                type="button"
                onClick={() => setChangingCategory(true)}
                className="inline-flex items-center rounded-full border border-line bg-white px-2.5 py-0.5 text-sm font-semibold text-muted hover:border-brand/40"
              >
                {copy.productName} · Change
              </button>
            ) : null}
          </span>
        }
        description={`${copy?.moduleSubtitle ?? 'Your digital catalogue'} — ${selected ? selected.name : 'select a location'}.`}
        actions={<CommerceSectionSwitch />}
      />

      {!selected ? (
        <p className="mt-6 text-sm text-muted">Select a location at the top to edit your catalogue.</p>
      ) : null}

      {message ? (
        <p className="mt-4 rounded-xl bg-brand/10 px-3 py-2 text-sm text-brand-dark">{message}</p>
      ) : null}
      {error ? <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      {selected && hub && copy && (hub.needsOnboarding || changingCategory) ? (
        <QuickCommerceOnboarding
          key={changingCategory ? 'change' : 'setup'}
          options={hub.onboardingOptions}
          busy={busy}
          initialPrimary={hub.businessCategory}
          initialAlso={hub.businessSubcategories}
          title={changingCategory ? 'Change business type' : undefined}
          subtitle={
            changingCategory
              ? 'Pick a new primary type. Your catalogue items stay as they are.'
              : undefined
          }
          onCancel={changingCategory ? () => setChangingCategory(false) : undefined}
          onComplete={completeOnboarding}
        />
      ) : null}

      {selected && hub && copy && !hub.needsOnboarding && !changingCategory ? (
        <>
          {(() => {
            const active = categoryLabel(hub.onboardingOptions, hub.businessCategory);
            const extras = hub.businessSubcategories
              .map((id) => categoryLabel(hub.onboardingOptions, id))
              .filter(Boolean) as { emoji: string; title: string }[];
            if (!active) return null;
            return (
              <div
                className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-white px-4 py-3"
                role="status"
              >
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">Active type</span>
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                  <span aria-hidden>{active.emoji}</span>
                  {active.title}
                </span>
                {extras.length > 0 ? (
                  <span className="text-sm text-muted">
                    · Also:{' '}
                    {extras.map((row, i) => (
                      <span key={row.title}>
                        {i > 0 ? ', ' : ''}
                        {row.emoji} {row.title}
                      </span>
                    ))}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => setChangingCategory(true)}
                  className="ml-auto inline-flex min-h-9 items-center rounded-xl border border-line px-3 text-xs font-semibold text-ink hover:border-brand/40"
                >
                  Change
                </button>
              </div>
            );
          })()}
          {!unlocked ? (
            <div className="mt-6 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Guest menu is locked.{' '}
                <Link to="/app/subscription" className="font-semibold underline">
                  Activate Quick Commerce
                </Link>{' '}
                to publish {hub.publicPath}.
              </p>
            </div>
          ) : null}

          <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,320px)]">
            <div className="min-w-0">
              <CatalogWorkspaceTabs
                tabs={workspaceTabs}
                activeId={workspaceTab}
                onChange={setWorkspaceTab}
              />

              {workspaceTab === 'qr' ? (
                <div className="mt-6 max-w-xl">
                  <QrProductCard
                    title="Commerce QR & link"
                    purpose="Guests scan to browse your catalogue"
                    publicUrl={hub.publicUrl}
                    publicPath={hub.publicPath}
                    unlocked={unlocked}
                    lockReason={planGate === 'expired' ? 'expired' : 'inactive'}
                    statusLabel={productStatusLabel(unlocked, hub.menuAccess.status)}
                    manageHref="/app/qr"
                    manageLabel="All QR codes"
                    unlockTo="/app/subscription"
                  />
                  <CatalogBannerUpload
                    locationId={selected.id}
                    bannerUrl={hub.catalogBannerUrl ?? null}
                    onUpdated={reload}
                  />
                  <div className="mt-4 rounded-2xl border border-line bg-white p-4">
                    <QuickCommerceCatalogLayoutSettings
                      locationId={selected.id}
                      onSaved={() => void reload()}
                    />
                  </div>
                  <div className="mt-4 rounded-2xl border border-line bg-white p-4">
                    <QuickCommerceCartSettings locationId={selected.id} />
                  </div>
                  <label className="mt-4 block rounded-2xl border border-line bg-white p-4 text-sm">
                    <span className="font-semibold">Custom slug</span>
                    <input
                      className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-mono text-sm"
                      defaultValue={hub.slug}
                      disabled={busy}
                      onBlur={(e) => {
                        const next = e.target.value.trim();
                        if (next && next !== hub.slug) void saveSlug(next);
                      }}
                    />
                  </label>
                </div>
              ) : null}

              {workspaceTab === 'bundles' && bundlesIsCombos && selected ? (
                <QuickCommerceCombosPanel
                  locationId={selected.id}
                  itemLabel={copy.itemLabel}
                  bundleTabLabel={bundlesTabLabel}
                  combos={hub.combos ?? []}
                  categories={hub.categories}
                  categoryScoped={categoryScoped}
                  imagePlaceholder={imagePlaceholder}
                  onChanged={() => void reload()}
                  onError={(msg) => setError(msg || null)}
                  onMessage={(msg) => setMessage(msg)}
                />
              ) : null}

              {workspaceTab === 'bundles' && !bundlesIsCombos ? (
                <div className="mt-6">
                  <p className="text-sm text-muted">
                    Organise {copy.categoryLabelPlural.toLowerCase()} — add products on the Products tab.
                  </p>
                  <div className="mt-4 flex flex-wrap items-end gap-2">
                    <label className="flex-1 text-sm">
                      <span className="font-semibold">{copy.addCategory}</span>
                      <input
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        placeholder={copy.categoryLabel}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void addCategory()}
                      className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-brand px-4 text-sm font-semibold text-white"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </div>
                  {hub.categories.length === 0 ? (
                    <p className="mt-4 text-sm text-muted">No {copy.categoryLabel.toLowerCase()} yet.</p>
                  ) : (
                    <ul className="mt-6 space-y-3">
                      {hub.categories.map((category) => (
                        <li
                          key={category.id}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3 ${
                            bundleCategoryDragOverId === category.id ? 'ring-2 ring-brand/30' : ''
                          }`}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setBundleCategoryDragOverId(category.id);
                          }}
                          onDragLeave={() => setBundleCategoryDragOverId(null)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setBundleCategoryDragOverId(null);
                            const fromId = dragIdFromDataTransfer(e.dataTransfer);
                            if (fromId && fromId !== category.id) reorderCategories(fromId, category.id);
                          }}
                        >
                          <button
                            type="button"
                            draggable
                            aria-label={`Drag to reorder ${category.name}`}
                            className="cursor-grab touch-none text-muted/50 active:cursor-grabbing"
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', category.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                          >
                            <GripVertical className="h-5 w-5" aria-hidden />
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">{category.name}</p>
                            <p className="text-xs text-muted">
                              {category.items.length}{' '}
                              {category.items.length === 1 ? copy.itemLabel.toLowerCase() : copy.itemLabelPlural.toLowerCase()}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setWorkspaceTab('primary')}
                              className="rounded-xl border border-line px-3 py-1.5 text-xs font-semibold"
                            >
                              Manage {copy.itemLabelPlural.toLowerCase()}
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeCategory(category.id)}
                              className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-700"
                              aria-label={`Delete ${category.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}

              {workspaceTab === 'import' && selected && hub ? (
                <CatalogBulkImport
                  locationId={selected.id}
                  priceVariantScope={hub.priceVariantScope}
                  categories={hub.categories}
                  itemLabelPlural={copy.itemLabelPlural}
                  onComplete={reload}
                  onError={setError}
                  onMessage={setMessage}
                />
              ) : null}

              {workspaceTab === 'featured' ? (
                <CatalogOffersSection
                  featuredTabLabel={featuredTabLabel}
                  itemLabel={copy.itemLabel}
                  imagePlaceholder={imagePlaceholder}
                  featured={offerRows.featured}
                  candidates={offerRows.candidates}
                  onAdd={(itemId) => void toggleItemFeatured(itemId, true)}
                  onRemove={(itemId) => void toggleItemFeatured(itemId, false)}
                />
              ) : null}

              {workspaceTab === 'orders' && selected ? (
                <div className="mt-6">
                  <QuickCommerceOrdersPanel
                    locationId={selected.id}
                  />
                </div>
              ) : null}

              {workspaceTab === 'unavailable' ? (
                <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-white">
                  {unavailableCatalogEntries.length === 0 ? (
                    <p className="px-4 py-10 text-center text-sm text-muted">
                      Nothing hidden — items you turn off in the catalogue will appear here and on the guest
                      menu under {copy.tabs.find((t) => t.id === 'unavailable')?.label ?? 'Not available'}.
                    </p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {unavailableCatalogEntries.map(({ item, category }) => (
                        <li key={item.id}>
                          <CatalogItemCard
                            itemId={item.id}
                            name={item.name}
                            description={item.description}
                            priceLabel={formatMenuItemPrice(item)}
                            variantRows={menuItemVariantRows(
                              item,
                              itemPriceVariants(
                                item,
                                category.priceVariants ?? [],
                                categoryScoped,
                              ),
                            )}
                            imageUrls={item.imageUrls}
                            imageUrl={item.imageUrl}
                            imagePlaceholder={imagePlaceholder}
                            showVegBadge={copy.showVegBadge}
                            isNonVeg={item.isNonVeg}
                            isAvailable={item.isAvailable}
                            onToggleAvailable={(next) => void toggleItemAvailable(item, next)}
                            onEdit={() => startEditItem(item, category, categoryScoped)}
                            onRemove={() => void removeItem(item.id)}
                            onToggleFeatured={(next) => void toggleItemFeatured(item.id, next)}
                            isFeatured={item.isFeatured}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}

              {workspaceTab !== 'primary' &&
              workspaceTab !== 'bundles' &&
              workspaceTab !== 'qr' &&
              workspaceTab !== 'import' &&
              workspaceTab !== 'featured' &&
              workspaceTab !== 'orders' &&
              workspaceTab !== 'unavailable' ? (
                <div className="mt-6 rounded-2xl border border-dashed border-line bg-paper px-5 py-10 text-center">
                  <p className="font-semibold">{copy.tabs.find((t) => t.id === workspaceTab)?.label}</p>
                  <p className="mt-2 text-sm text-muted">This section is on the roadmap — your categories still work below.</p>
                </div>
              ) : null}

              {workspaceTab === 'primary' ? (
                <div className="mt-6 space-y-6">
                  <CatalogCategoryPills
                    categories={hub.categories}
                    activeId={selectedCategoryId}
                    onSelect={setSelectedCategoryId}
                    onReorder={reorderCategories}
                    addLabel={copy.addCategory}
                    newName={newCategory}
                    onNewNameChange={setNewCategory}
                    showAddField={showAddCategoryField}
                    onToggleAddField={() => setShowAddCategoryField((v) => !v)}
                    onAdd={() => {
                      void addCategory().then(() => {
                        setShowAddCategoryField(false);
                      });
                    }}
                  />

                  {hub.categories.length === 0 ? (
                    <p className="text-sm text-muted">No {copy.categoryLabel.toLowerCase()} yet.</p>
                  ) : selectedCategoryId === 'all' ? (
                    <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
                      <div className="hidden gap-3 border-b border-line bg-surface-2 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted sm:grid sm:grid-cols-[minmax(0,1fr)_8rem_5rem]">
                        <span>Product</span>
                        <span>Price</span>
                        <span className="text-right">Edit</span>
                      </div>
                      <ul className="divide-y divide-line">
                        {allCatalogEntries.length === 0 ? (
                          <li className="px-4 py-10 text-center text-sm text-muted">
                            No {copy.itemLabelPlural.toLowerCase()} yet — pick a category to add items.
                          </li>
                        ) : null}
                        {allCatalogEntries.map(({ item, category }) => (
                          <li key={item.id}>
                            {editingItemId === item.id ? (
                              renderCatalogItemEdit(
                                category,
                                item,
                                category.priceVariants ?? [],
                              )
                            ) : (
                              <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:grid sm:grid-cols-[minmax(0,1fr)_8rem_5rem] sm:items-center">
                                <div className="min-w-0 flex-1">
                                  <p className="font-semibold text-ink">{item.name}</p>
                                  <p className="text-xs text-muted">{category.name}</p>
                                </div>
                                <p className="font-semibold tabular-nums text-ink">
                                  {formatMenuItemPrice(item)}
                                </p>
                                <div className="flex justify-end sm:justify-end">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      startEditItem(item, category, categoryScoped ?? false)
                                    }
                                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-xs font-semibold text-ink hover:border-brand/40"
                                  >
                                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                                    Edit
                                  </button>
                                </div>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    categoriesInView.map((category) => {
                      const draft = itemDrafts[category.id] ?? emptyItemDraft();
                      const variants = category.priceVariants ?? [];
                      return (
                        <div key={category.id}>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-lg font-bold text-ink">{category.name}</h2>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const el = document.getElementById(`add-item-${category.id}`);
                                  el?.focus();
                                }}
                                className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-brand px-3 text-sm font-semibold text-white"
                              >
                                <Plus className="h-4 w-4" aria-hidden />
                                {copy.addItem}
                              </button>
                              <span className="text-xs text-muted">
                                {category.items.length}{' '}
                                {category.items.length === 1
                                  ? copy.itemLabel.toLowerCase()
                                  : copy.itemLabelPlural.toLowerCase()}
                              </span>
                              <CatalogActionMenu
                                ariaLabel={`Actions for ${category.name}`}
                                actions={[
                                  {
                                    label: 'Delete category',
                                    danger: true,
                                    onClick: () => {
                                      if (
                                        window.confirm(
                                          `Delete "${category.name}" and all its ${copy.itemLabelPlural.toLowerCase()}?`,
                                        )
                                      ) {
                                        void removeCategory(category.id);
                                      }
                                    },
                                  },
                                ]}
                              />
                            </div>
                          </div>

                          {categoryScoped ? (
                            <CategoryPriceVariantsEditor
                              variants={variants}
                              busy={busy}
                              onSave={(priceVariants) =>
                                void saveCategoryVariants(category.id, priceVariants)
                              }
                            />
                          ) : null}

                          <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
                            <div className="hidden gap-3 border-b border-line bg-surface-2 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted sm:grid sm:grid-cols-[minmax(0,1fr)_8rem_7rem_5rem]">
                              <span>Product</span>
                              <span>Price range</span>
                              <span>On menu</span>
                              <span className="text-right">Actions</span>
                            </div>
                          <ul className="divide-y divide-line">
                            {category.items.length === 0 ? (
                              <li className="px-4 py-10 text-center text-sm text-muted">
                                No products in this category yet — add one below.
                              </li>
                            ) : null}
                            {category.items
                              .filter((item) => item.isAvailable)
                              .map((item) => {
                              return (
                                <li key={item.id}>
                                  {editingItemId === item.id ? (
                                    renderCatalogItemEdit(category, item, variants)
                                  ) : (
                                    <CatalogItemCard
                                      itemId={item.id}
                                      onReorder={(fromId, toId) =>
                                        reorderItems(category.id, fromId, toId)
                                      }
                                      dragOver={itemDragOverId === item.id}
                                      onDragOverChange={(over) =>
                                        setItemDragOverId(over ? item.id : null)
                                      }
                                      name={item.name}
                                      description={item.description}
                                      priceLabel={formatMenuItemPrice(item)}
                                      variantRows={menuItemVariantRows(
                                        item,
                                        itemPriceVariants(
                                          item,
                                          category.priceVariants ?? [],
                                          categoryScoped,
                                        ),
                                      )}
                                      imageUrls={item.imageUrls}
                                      imageUrl={item.imageUrl}
                                      imagePlaceholder={imagePlaceholder}
                                      showVegBadge={copy.showVegBadge}
                                      isNonVeg={item.isNonVeg}
                                      isAvailable={item.isAvailable}
                                      onToggleAvailable={(next) =>
                                        void toggleItemAvailable(item, next)
                                      }
                                      onEdit={() =>
                                        startEditItem(item, category, categoryScoped ?? false)
                                      }
                                      onRemove={() => void removeItem(item.id)}
                                      isFeatured={item.isFeatured ?? false}
                                      onToggleFeatured={(next) => void toggleItemFeatured(item.id, next)}
                                    />
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                          </div>

                          <CatalogAddItemForm
                            inputId={`add-item-${category.id}`}
                            itemLabel={copy.itemLabel}
                            addLabel={copy.addItem}
                            showVegBadge={copy.showVegBadge}
                            categoryScoped={categoryScoped ?? false}
                            variants={variants}
                            draft={draft}
                            onDraftChange={(next) =>
                              setItemDrafts((prev) => ({ ...prev, [category.id]: next }))
                            }
                            onAdd={() => void addItem(category.id)}
                          />
                        </div>
                      );
                    })
                  )}
                </div>
              ) : null}
            </div>

            <div className="lg:sticky lg:top-6 lg:z-10 lg:max-h-[calc(100vh-1.5rem)] lg:self-start">
              <MenuGuestPreview
                locationName={selected.name}
                address={hub.address ?? null}
                phone={hub.phone ?? null}
                copy={copy}
                categories={hub.categories}
                combos={hub.combos ?? []}
                imagePlaceholder={imagePlaceholder}
                catalogBannerUrl={hub.catalogBannerUrl ?? null}
                locked={!unlocked}
                priceVariantScope={hub.priceVariantScope}
                activeCategoryId={previewCategoryPill}
                featuredTabLabel={featuredTabLabel}
                comboTabLabel={comboTabLabel}
                catalogGuestLayout={guestCatalogLayout}
                slug={hub.slug}
                menuCartEnabled={Boolean(hub.menuCartEnabled)}
              />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
