import type { PriceVariant } from '../../lib/menu-pricing';
import { ItemPriceVariantsEditor } from './ItemPriceVariantsEditor';
import { MenuItemPriceInputs } from './MenuItemPriceInputs';

export type CatalogAddItemDraft = {
  name: string;
  description: string;
  price: string;
  isNonVeg: boolean;
  variantPrices: Record<string, string>;
  productOptions: { id?: string; name: string; price: string }[];
};

type Props = {
  inputId: string;
  itemLabel: string;
  addLabel: string;
  showVegBadge: boolean;
  categoryScoped: boolean;
  variants: PriceVariant[];
  draft: CatalogAddItemDraft;
  onDraftChange: (next: CatalogAddItemDraft) => void;
  onAdd: () => void;
};

export function CatalogAddItemForm({
  inputId,
  itemLabel,
  addLabel,
  showVegBadge,
  categoryScoped,
  variants,
  draft,
  onDraftChange,
  onAdd,
}: Props) {
  return (
    <div className="mt-3 rounded-xl border border-dashed border-line/80 bg-paper/50 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={inputId}
          placeholder={itemLabel}
          className="min-w-[8rem] flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm"
          value={draft.name}
          onChange={(e) => onDraftChange({ ...draft, name: e.target.value })}
        />
        {categoryScoped ? (
          <MenuItemPriceInputs
            compact
            variants={variants}
            singlePrice={draft.price}
            variantPrices={draft.variantPrices}
            onSinglePriceChange={(price) => onDraftChange({ ...draft, price })}
            onVariantPriceChange={(variantId, value) =>
              onDraftChange({
                ...draft,
                variantPrices: { ...draft.variantPrices, [variantId]: value },
              })
            }
          />
        ) : (
          <ItemPriceVariantsEditor
            options={draft.productOptions}
            singlePrice={draft.price}
            onOptionsChange={(productOptions) => onDraftChange({ ...draft, productOptions })}
            onSinglePriceChange={(price) => onDraftChange({ ...draft, price })}
          />
        )}
        {showVegBadge ? (
          <label className="inline-flex shrink-0 items-center gap-1.5 text-xs text-ink">
            <input
              type="checkbox"
              checked={draft.isNonVeg}
              onChange={(e) => onDraftChange({ ...draft, isNonVeg: e.target.checked })}
            />
            Non-veg
          </label>
        ) : null}
        <button
          type="button"
          onClick={onAdd}
          className="shrink-0 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white"
        >
          {addLabel}
        </button>
      </div>
      <input
        type="text"
        placeholder="Description (optional)"
        className="mt-2 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm text-muted"
        value={draft.description}
        onChange={(e) => onDraftChange({ ...draft, description: e.target.value })}
      />
    </div>
  );
}