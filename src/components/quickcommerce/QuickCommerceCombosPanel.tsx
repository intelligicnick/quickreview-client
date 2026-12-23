import { useMemo, useState } from 'react';
import { Layers, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { formatInr } from '../../lib/menu-pricing';
import {
  comboPricePreview,
  createMenuCombo,
  deleteMenuCombo,
  updateMenuCombo,
  MENU_BUNDLE_MAX_LINES,
  MENU_BUNDLE_MIN_LINES,
  type MenuCombo,
  type MenuComboDiscountType,
  type MenuComboLineInput,
} from '../../lib/menu-combos';
import { MenuComboCombinedImage } from '../menu/MenuComboCombinedImage';
import type { MenuImagePlaceholder } from '../menu/MenuItemImageCarousel';

type CatalogItem = {
  id: string;
  name: string;
  isAvailable: boolean;
  priceInr: number | null;
  displayPriceInr?: number | null;
  variantPrices?: { variantId: string; priceInr: number }[];
  priceVariants?: { id: string; name: string }[];
  imageUrl?: string | null;
  imageUrls?: string[];
};

function itemPhoto(item: CatalogItem): string | null {
  return item.imageUrls?.[0] ?? item.imageUrl ?? null;
}

type Props = {
  locationId: string;
  itemLabel: string;
  combos: MenuCombo[];
  categories: Array<{ id: string; name: string; items: CatalogItem[]; priceVariants?: { id: string; name: string }[] }>;
  categoryScoped: boolean;
  onChanged: () => void;
  onError: (message: string) => void;
  onMessage: (message: string) => void;
  imagePlaceholder?: MenuImagePlaceholder;
  /** Tab label: Combos, Packages, etc. */
  bundleTabLabel?: string;
};

type DishOption = {
  itemId: string;
  itemName: string;
  categoryName: string;
  variantId: string | null;
  variantLabel: string | null;
  unitPriceInr: number;
  imageUrl: string | null;
  key: string;
};

function dishOptionsFromCategories(
  categories: Props['categories'],
  categoryScoped: boolean,
): DishOption[] {
  const out: DishOption[] = [];
  for (const cat of categories) {
    for (const item of cat.items) {
      if (!item.isAvailable) continue;
      const variants = item.variantPrices ?? [];
      const variantDefs = categoryScoped ? (cat.priceVariants ?? []) : (item.priceVariants ?? []);
      if (variants.length > 1) {
        for (const vp of variants) {
          const label = variantDefs.find((v) => v.id === vp.variantId)?.name ?? null;
          out.push({
            itemId: item.id,
            itemName: item.name,
            categoryName: cat.name,
            variantId: vp.variantId,
            variantLabel: label,
            unitPriceInr: vp.priceInr,
            imageUrl: itemPhoto(item),
            key: `${item.id}:${vp.variantId}`,
          });
        }
      } else {
        const price = item.displayPriceInr ?? item.priceInr;
        if (price == null) continue;
        out.push({
          itemId: item.id,
          itemName: item.name,
          categoryName: cat.name,
          variantId: null,
          variantLabel: null,
          unitPriceInr: price,
          imageUrl: itemPhoto(item),
          key: item.id,
        });
      }
    }
  }
  return out;
}

function linesFromKeys(keys: string[], options: DishOption[]): MenuComboLineInput[] | null {
  const filled = keys.filter(Boolean);
  if (filled.length < MENU_BUNDLE_MIN_LINES) return null;
  if (new Set(filled).size !== filled.length) return null;
  const lines: MenuComboLineInput[] = [];
  for (const key of filled) {
    const row = options.find((o) => o.key === key);
    if (!row) return null;
    lines.push({ itemId: row.itemId, variantId: row.variantId });
  }
  return lines;
}

type FormState = {
  name: string;
  dishKeys: string[];
  discountType: MenuComboDiscountType;
  discountValue: string;
};

function emptyForm(): FormState {
  return { name: '', dishKeys: ['', ''], discountType: 'percent', discountValue: '10' };
}

function bundleSingular(label: string): string {
  const lower = label.trim().toLowerCase();
  if (lower.endsWith('s') && lower.length > 3) return lower.slice(0, -1);
  return lower;
}

export function QuickCommerceCombosPanel({
  locationId,
  itemLabel,
  combos,
  categories,
  categoryScoped,
  onChanged,
  onError,
  onMessage,
  imagePlaceholder = 'food',
  bundleTabLabel = 'Combo',
}: Props) {
  const bundleName = bundleSingular(bundleTabLabel);
  const bundleNameTitle = bundleTabLabel.trim() || 'Bundle';
  const dishOptions = useMemo(
    () => dishOptionsFromCategories(categories, categoryScoped),
    [categories, categoryScoped],
  );

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busy, setBusy] = useState(false);

  const formComboImageLines = useMemo(() => {
    const keys = form.dishKeys.filter(Boolean);
    if (keys.length < MENU_BUNDLE_MIN_LINES) return null;
    return keys
      .map((key) => dishOptions.find((o) => o.key === key))
      .filter((row): row is DishOption => Boolean(row))
      .map((row) => ({ name: row.itemName, imageUrl: row.imageUrl }));
  }, [form.dishKeys, dishOptions]);

  const preview = useMemo(() => {
    const lines = linesFromKeys(form.dishKeys, dishOptions);
    if (!lines) return null;
    const keySet = new Set(form.dishKeys.filter(Boolean));
    const subtotal = dishOptions
      .filter((o) => keySet.has(o.key))
      .reduce((s, o) => s + o.unitPriceInr, 0);
    const value = Number(form.discountValue);
    if (!Number.isFinite(value) || value < 0) return null;
    const comboPrice = comboPricePreview(subtotal, form.discountType, value);
    return { subtotal, comboPrice, savings: Math.max(0, subtotal - comboPrice) };
  }, [form, dishOptions]);

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm());
    setOpen(true);
  }

  function startEdit(combo: MenuCombo) {
    const keys = combo.lines.map((line) => {
      const variantPart = line.variantId ? `:${line.variantId}` : '';
      return `${line.itemId}${variantPart}`;
    });
    setEditingId(combo.id);
    setForm({
      name: combo.name,
      dishKeys: keys.length >= MENU_BUNDLE_MIN_LINES ? keys : [...keys, '', ''].slice(0, MENU_BUNDLE_MIN_LINES),
      discountType: combo.discountType,
      discountValue: String(combo.discountValue),
    });
    setOpen(true);
  }

  function setDishKey(index: number, value: string) {
    setForm((f) => ({
      ...f,
      dishKeys: f.dishKeys.map((k, i) => (i === index ? value : k)),
    }));
  }

  function addDishRow() {
    setForm((f) =>
      f.dishKeys.length >= MENU_BUNDLE_MAX_LINES
        ? f
        : { ...f, dishKeys: [...f.dishKeys, ''] },
    );
  }

  function removeDishRow(index: number) {
    setForm((f) =>
      f.dishKeys.length <= MENU_BUNDLE_MIN_LINES
        ? f
        : { ...f, dishKeys: f.dishKeys.filter((_, i) => i !== index) },
    );
  }

  async function save() {
    const lines = linesFromKeys(form.dishKeys, dishOptions);
    const discountValue = Number(form.discountValue);
    if (!form.name.trim()) {
      onError(`${bundleNameTitle} name is required`);
      return;
    }
    if (!lines) {
      onError(`Pick at least ${MENU_BUNDLE_MIN_LINES} different ${itemLabel.toLowerCase()}s`);
      return;
    }
    if (!Number.isFinite(discountValue) || discountValue < 0) {
      onError('Enter a valid discount');
      return;
    }
    if (form.discountType === 'percent' && discountValue > 100) {
      onError('Percent discount cannot exceed 100');
      return;
    }
    setBusy(true);
    onError('');
    try {
      const payload = {
        name: form.name.trim(),
        lines,
        discountType: form.discountType,
        discountValue,
      };
      if (editingId) {
        await updateMenuCombo(locationId, editingId, payload);
        onMessage(`${bundleNameTitle} updated`);
      } else {
        await createMenuCombo(locationId, payload);
        onMessage(`${bundleNameTitle} created`);
      }
      setOpen(false);
      onChanged();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Could not save combo');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await deleteMenuCombo(locationId, id);
      onMessage(`${bundleNameTitle} removed`);
      onChanged();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Could not delete');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm text-muted">
        Bundle <strong>multiple {itemLabel.toLowerCase()}s</strong> ({MENU_BUNDLE_MIN_LINES}–{MENU_BUNDLE_MAX_LINES}) at a
        lower price — discount in % or ₹ off the combined total. Guests see {bundleName}s on your menu and in the
        cart.
      </p>

      <button
        type="button"
        onClick={startCreate}
        disabled={dishOptions.length < MENU_BUNDLE_MIN_LINES || busy}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        <Plus className="h-4 w-4" />
        New {bundleName}
      </button>

      {dishOptions.length < MENU_BUNDLE_MIN_LINES ? (
        <p className="text-sm text-muted">
          Add at least {MENU_BUNDLE_MIN_LINES} priced {itemLabel.toLowerCase()}s on the Menu tab first.
        </p>
      ) : null}

      {combos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper px-5 py-10 text-center">
          <Layers className="mx-auto h-8 w-8 text-muted/40" aria-hidden />
          <p className="mt-3 font-semibold text-ink">No {bundleName}s yet</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {combos.map((combo) => (
            <li key={combo.id} className="rounded-2xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 gap-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-2">
                    <MenuComboCombinedImage
                      lines={combo.lines}
                      comboName={combo.name}
                      placeholder={imagePlaceholder}
                    />
                  </div>
                  <div className="min-w-0">
                  <p className="font-bold text-ink">{combo.name}</p>
                  <ul className="mt-2 space-y-1 text-sm text-muted">
                    {combo.lines.map((line, i) => (
                      <li key={i}>
                        {line.name}
                        {line.variantLabel ? ` (${line.variantLabel})` : ''} · {formatInr(line.unitPriceInr)}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-sm">
                    <span className="text-muted line-through">{formatInr(combo.subtotalInr)}</span>{' '}
                    <span className="font-bold text-brand">{formatInr(combo.comboPriceInr)}</span>
                    <span className="text-muted">
                      {' '}
                      · save {formatInr(combo.savingsInr)} (
                      {combo.discountType === 'percent'
                        ? `${combo.discountValue}% off`
                        : `${formatInr(combo.discountValue)} off`}
                      )
                    </span>
                  </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(combo)}
                    className="rounded-lg border border-line p-2"
                    aria-label="Edit combo"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(combo.id)}
                    className="rounded-lg border border-line p-2 text-red-700"
                    aria-label="Delete combo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center">
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editingId ? `Edit ${bundleName}` : `New ${bundleName}`}
              </h3>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formComboImageLines ? (
              <div className="mt-4 h-32 overflow-hidden rounded-xl border border-line bg-surface-2">
                <MenuComboCombinedImage
                  lines={formComboImageLines}
                  comboName={form.name.trim() || bundleNameTitle}
                  placeholder={imagePlaceholder}
                />
              </div>
            ) : null}

            <label className="mt-4 block text-sm">
              <span className="font-semibold">{bundleNameTitle} name</span>
              <input
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Starter pack"
              />
            </label>

            <div className="mt-3 space-y-2">
              <span className="text-sm font-semibold">Items in {bundleName}</span>
              {form.dishKeys.map((dishKey, index) => {
                const taken = new Set(form.dishKeys.filter((k, i) => k && i !== index));
                return (
                  <div key={index} className="flex gap-2">
                    <select
                      className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-sm"
                      value={dishKey}
                      onChange={(e) => setDishKey(index, e.target.value)}
                    >
                      <option value="">Choose {itemLabel.toLowerCase()} {index + 1}…</option>
                      {dishOptions
                        .filter((o) => !taken.has(o.key) || o.key === dishKey)
                        .map((o) => (
                          <option key={o.key} value={o.key}>
                            {o.itemName}
                            {o.variantLabel ? ` (${o.variantLabel})` : ''} · {o.categoryName} ·{' '}
                            {formatInr(o.unitPriceInr)}
                          </option>
                        ))}
                    </select>
                    {form.dishKeys.length > MENU_BUNDLE_MIN_LINES ? (
                      <button
                        type="button"
                        onClick={() => removeDishRow(index)}
                        className="shrink-0 rounded-lg border border-line p-2 text-red-700"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
              {form.dishKeys.length < MENU_BUNDLE_MAX_LINES ? (
                <button
                  type="button"
                  onClick={addDishRow}
                  className="text-sm font-semibold text-brand"
                >
                  + Add another {itemLabel.toLowerCase()}
                </button>
              ) : null}
            </div>

            <fieldset className="mt-4">
              <legend className="text-sm font-semibold">Discount</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {(['percent', 'inr'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, discountType: type }))}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                      form.discountType === type ? 'bg-ink text-white' : 'border border-line'
                    }`}
                  >
                    {type === 'percent' ? '% off' : '₹ off'}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={0}
                max={form.discountType === 'percent' ? 100 : undefined}
                className="mt-2 w-full rounded-xl border border-line px-3 py-2 text-sm"
                value={form.discountValue}
                onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))}
                placeholder={form.discountType === 'percent' ? 'e.g. 15' : 'e.g. 50'}
              />
            </fieldset>

            {preview ? (
              <p className="mt-4 rounded-xl bg-paper px-3 py-2 text-sm">
                Regular {formatInr(preview.subtotal)} → {bundleName}{' '}
                <strong className="text-brand">{formatInr(preview.comboPrice)}</strong> (save{' '}
                {formatInr(preview.savings)})
              </p>
            ) : null}

            <button
              type="button"
              disabled={busy}
              onClick={() => void save()}
              className="mt-5 min-h-11 w-full rounded-xl bg-brand font-semibold text-white disabled:opacity-60"
            >
              {busy ? 'Saving…' : editingId ? `Save ${bundleName}` : `Create ${bundleName}`}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}