import { useId, useRef, useState, type FormEvent } from 'react';
import { Pencil } from 'lucide-react';
import { api } from '../../lib/api';
import { snapshotJson } from '../../lib/form-snapshot';
import { itemExtrasFromDraft, itemPriceOptionsFromDraft, parsePriceInput, type ItemExtraDraft, type ProductOptionDraft, variantPricesFromDraft } from '../../lib/menu-pricing';
import { ItemExtrasEditor } from './ItemExtrasEditor';
import type { Hub, MenuCategory, MenuItem } from '../../pages/QuickMenuPage';
import { Alert, Button, Field, Segmented, useIsMobile } from '../ui';
import { CategoryDialog } from './CatalogCategories';
import { CatalogDialog } from './CatalogDialog';
import { CategoryField } from './CategoryPicker';
import { ItemPriceVariantsEditor } from './ItemPriceVariantsEditor';
import { MenuItemPhotoUpload, uploadItemPhoto } from './MenuItemPhotoUpload';
import { MenuItemPriceInputs } from './MenuItemPriceInputs';
import { control, errorText, FieldGroup, labelText, menuBase, SwitchRow } from './catalog-ui';

type Draft = {
  name: string;
  description: string;
  price: string;
  isNonVeg: boolean;
  isAvailable: boolean;
  isFeatured: boolean;
  variantPrices: Record<string, string>;
  productOptions: ProductOptionDraft[];
  itemExtras: ItemExtraDraft[];
};

type Props = {
  hub: Hub;
  category?: MenuCategory;
  item?: MenuItem;
  onClose: () => void;
  onDelete?: () => void;
  onSaved: (categoryId: string, again: boolean, warning?: string) => void;
  refresh: (message?: string) => Promise<void>;
};

function initialDraft(item: MenuItem | undefined, categoryScoped: boolean): Draft {
  const variantPrices: Record<string, string> = {};
  for (const row of item?.variantPrices ?? []) variantPrices[row.variantId] = String(row.priceInr);
  return {
    name: item?.name ?? '',
    description: item?.description ?? '',
    price: String(item?.priceInr ?? ''),
    isNonVeg: item?.isNonVeg ?? false,
    isAvailable: item?.isAvailable ?? true,
    isFeatured: item?.isFeatured ?? false,
    variantPrices,
    productOptions: categoryScoped ? [] : (item?.priceVariants ?? []).map(({ id, name }) => ({ id, name, price: variantPrices[id] ?? '' })),
    itemExtras: (item?.extras ?? []).map(({ id, name, priceInr }) => ({ id, name, price: String(priceInr) })),
  };
}

export function CatalogAddItemForm({ hub, category, item, onClose, onDelete, onSaved, refresh }: Props) {
  const mobile = useIsMobile();
  const { copy } = hub;
  const categoryScoped = hub.priceVariantScope === 'category';
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const submitting = useRef(false);
  const again = useRef(false);
  // Photo updates replace the hub and item objects. Only seed editable fields when opening.
  const [initial, setInitial] = useState(() => ({
    categoryId: item?.categoryId ?? category?.id ?? hub.categories[0]?.id ?? '',
    draft: initialDraft(item, categoryScoped),
  }));
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [draft, setDraft] = useState(initial.draft);
  const [photo, setPhoto] = useState<File | null>(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [editingSizes, setEditingSizes] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const selected = hub.categories.find((row) => row.id === categoryId);
  const variants = selected?.priceVariants ?? [];
  const dirty = Boolean(photo) || categoryId !== initial.categoryId || snapshotJson(draft) !== snapshotJson(initial.draft);
  const busy = saving || photoBusy;
  const noun = copy.itemLabel.toLowerCase();
  const place = copy.productName.toLowerCase();
  const feature = copy.tabs.find((t) => t.id === 'featured' && t.enabled);
  const focusName = () => form.current?.querySelector<HTMLInputElement>('input[name="name"]')?.focus();

  function change(patch: Partial<Draft>) {
    setError('');
    setSaved('');
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const repeat = again.current;
    again.current = false;
    if (busy || submitting.current || picking || (item && !dirty)) return;
    if (!selected) {
      setError(`Choose a ${copy.categoryLabel.toLowerCase()} first.`);
      if (!item) setPicking(true);
      return;
    }
    const name = draft.name.trim();
    if (!name) {
      setError(`Enter a name for this ${noun}.`);
      focusName();
      return;
    }
    const body: Record<string, unknown> = {
      name, description: draft.description.trim(), isNonVeg: draft.isNonVeg, isAvailable: draft.isAvailable,
      ...(feature && { isFeatured: draft.isFeatured }),
    };
    if (categoryScoped && variants.length) {
      const prices = variantPricesFromDraft(variants, draft.price, draft.variantPrices);
      if (!prices) return setError('Enter a price of zero or more for each size.');
      body.variantPrices = prices;
    } else if (!categoryScoped && draft.productOptions.length) {
      const names = draft.productOptions.map((option) => option.name.trim().toLowerCase());
      if (names.includes('')) return setError('Name every size.');
      if (new Set(names).size !== names.length) return setError('Use a different name for each size.');
      const options = itemPriceOptionsFromDraft(draft.productOptions, draft.price);
      if (!options) return setError('Enter a price of zero or more for each size.');
      body.itemPriceOptions = options;
    } else {
      const price = parsePriceInput(draft.price);
      if (price === null && (!categoryScoped || draft.price.trim())) return setError('Enter a price of zero or more.');
      body.priceInr = price;
      if (!categoryScoped && item) body.itemPriceOptions = [];
    }
    const extraDraft = draft.itemExtras.filter((row) => row.name.trim());
    if (extraDraft.length) {
      const names = extraDraft.map((row) => row.name.trim().toLowerCase());
      if (new Set(names).size !== names.length) return setError('Use a different name for each customize option.');
      const itemExtras = itemExtrasFromDraft(draft.itemExtras);
      if (!itemExtras) return setError('Enter a price of zero or more for each customize option.');
      body.itemExtras = itemExtras;
    } else if (item) {
      body.itemExtras = [];
    } else {
      body.itemExtras = [];
    }

    submitting.current = true;
    setSaving(true);
    setError('');
    let warning: string | undefined;
    try {
      const path = item ? `items/${item.id}` : `categories/${selected.id}/items`;
      const result = await api<{ id: string }>(`${menuBase(hub)}/${path}`, { method: item ? 'PATCH' : 'POST', body });
      if (photo) {
        // The item exists now, so a failed upload must not lead to a second create.
        await uploadItemPhoto(hub.locationId, result.id, 0, photo).catch(() => {
          warning = `“${name}” was saved, but its photo didn’t upload. Edit it to try again.`;
        });
      }
    } catch (err) {
      setError(errorText(err));
      return;
    } finally {
      submitting.current = false;
      setSaving(false);
    }
    if (repeat) {
      const next = { categoryId: selected.id, draft: initialDraft(undefined, categoryScoped) };
      setInitial(next);
      setDraft(next.draft);
      setPhoto(null);
      if (warning) setError(warning); else setSaved(`“${name}” saved. Add the next ${noun}.`);
      requestAnimationFrame(focusName);
    }
    onSaved(selected.id, repeat, warning);
  }

  return (
    <CatalogDialog
      title={item ? `Edit ${noun}` : copy.addItem}
      description={mobile ? undefined : item ? item.name : `Appears on your ${place} when you save`}
      busy={busy} dirty={dirty} error={error} onClose={onClose}
      onDelete={item && mobile ? onDelete : undefined} deleteLabel={`Delete ${noun}`}
      submit={{
        form: formId, label: `Save ${noun}`, disabled: picking || (Boolean(item) && !dirty) || !hub.categories.length,
        extra: !item && !mobile && (
          <Button type="submit" form={formId} variant="secondary" disabled={busy || picking || !hub.categories.length}
            onClick={() => { again.current = Boolean(form.current?.checkValidity()); }}>Save and add another</Button>
        ),
      }}>
      <form id={formId} ref={form} onSubmit={submit}>
        {/* Keeps Enter from triggering "Save and add another", the first submit in the footer. */}
        <button type="submit" hidden tabIndex={-1} aria-hidden />
        <fieldset className="flex min-w-0 flex-col gap-4 md:gap-5" disabled={saving}>
          {saved && <Alert variant="success">{saved}</Alert>}
          <div className="flex flex-col gap-4 md:flex-row">
            <MenuItemPhotoUpload
              locationId={hub.locationId} itemId={item?.id} pending={photo} onPending={setPhoto}
              imageUrls={item?.imageUrls?.length ? item.imageUrls : item?.imageUrl ? [item.imageUrl] : []}
              onUpdated={() => refresh()} onBusyChange={setPhotoBusy} />
            <div className="flex min-w-0 flex-1 flex-col gap-4 md:gap-3">
              <Field label="Name" name="name" required maxLength={160} data-autofocus={item && mobile ? undefined : true}
                value={draft.name} onChange={(e) => change({ name: e.target.value })} />
              {item ? (
                <Field label={copy.categoryLabel} value={selected?.name ?? 'Unavailable'} readOnly disabled />
              ) : hub.categories.length ? (
                <CategoryField hub={hub} selected={selected} open={picking} setOpen={setPicking}
                  onSelect={(id) => { setCategoryId(id); setError(''); }} />
              ) : <Alert variant="error">Create a {copy.categoryLabel.toLowerCase()} first.</Alert>}
            </div>
          </div>
          <FieldGroup label="Description (optional)">
            <textarea rows={2} maxLength={500} className={`${control} w-full resize-y px-3 py-2`}
              title="Use ; for a new line and - for bullets."
              value={draft.description} onChange={(e) => change({ description: e.target.value })} />
          </FieldGroup>
          {copy.showVegBadge && (
            <div className="flex flex-col gap-1.5">
              <span className={labelText}>Type</span>
              <Segmented aria-label="Type" className="md:self-start" value={draft.isNonVeg ? 'nonveg' : 'veg'}
                onChange={(next) => change({ isNonVeg: next === 'nonveg' })}
                options={[{ id: 'veg', label: 'Veg' }, { id: 'nonveg', label: 'Non-veg' }]} />
            </div>
          )}
          <section className="flex flex-col gap-3 md:border-t md:border-line md:pt-5">
            <div>
              <h3 className="text-base/[23px] font-semibold">Prices</h3>
              <p className="text-[13px]/[19px] text-muted max-md:hidden">
                {categoryScoped ? `Sizes are shared by every ${noun} in this ${copy.categoryLabel.toLowerCase()}` : 'One price, or one for each size'}
              </p>
            </div>
            {categoryScoped ? selected ? (
              <>
                <MenuItemPriceInputs variants={variants} singlePrice={draft.price} variantPrices={draft.variantPrices}
                  onSinglePriceChange={(price) => change({ price })}
                  onVariantPriceChange={(id, value) => change({ variantPrices: { ...draft.variantPrices, [id]: value } })} />
                <Button variant="link" className="self-start" onClick={() => setEditingSizes(true)}>
                  <Pencil aria-hidden />{variants.length ? 'Edit sizes' : 'Add sizes'}
                </Button>
              </>
            ) : <p className="text-muted">Choose a {copy.categoryLabel.toLowerCase()} to set prices.</p> : (
              <ItemPriceVariantsEditor options={draft.productOptions} singlePrice={draft.price}
                onOptionsChange={(productOptions) => change({ productOptions })}
                onSinglePriceChange={(price) => change({ price })} />
            )}
          </section>
          <section className="flex flex-col gap-3 md:border-t md:border-line md:pt-5">
            <div>
              <h3 className="text-base/[23px] font-semibold">Customize</h3>
              <p className="text-[13px]/[19px] text-muted max-md:hidden">Optional add-ons or removals guests can pick when ordering (free or paid).</p>
            </div>
            <ItemExtrasEditor extras={draft.itemExtras} onChange={(itemExtras) => change({ itemExtras })} />
          </section>
          <div className="flex flex-col gap-4 md:border-t md:border-line md:pt-5">
            <SwitchRow title="Available" hint={`Guests can see and ${hub.menuCartEnabled ? 'order' : 'browse'} it`}
              checked={draft.isAvailable} onChange={(isAvailable) => change({ isAvailable })} />
            {feature && <SwitchRow title={feature.label} hint={mobile ? 'Pinned to the top' : `Pins it to the top of your ${place}`}
              checked={draft.isFeatured} onChange={(isFeatured) => change({ isFeatured })} />}
          </div>
        </fieldset>
      </form>
      {editingSizes && selected && (
        <CategoryDialog hub={hub} change={{ kind: 'edit', category: selected }} onClose={() => setEditingSizes(false)}
          onSaved={() => { setEditingSizes(false); void refresh(); }} />
      )}
    </CatalogDialog>
  );
}
