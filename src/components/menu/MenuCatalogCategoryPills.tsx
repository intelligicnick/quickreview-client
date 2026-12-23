export type MenuCatalogPillId = 'all' | 'featured' | 'combos' | string;

type Props = {
  categories: Array<{ id: string; name: string }>;
  active: MenuCatalogPillId;
  featuredTabLabel: string;
  showFeaturedPill: boolean;
  comboTabLabel?: string;
  showComboPill?: boolean;
  onChange: (next: MenuCatalogPillId) => void;
  className?: string;
};

const pillBase = 'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold';

function pillClass(active: boolean) {
  return active ? 'bg-ink text-white' : 'border border-line bg-white text-ink';
}

export function MenuCatalogCategoryPills({
  categories,
  active,
  featuredTabLabel,
  showFeaturedPill,
  comboTabLabel = 'Combos',
  showComboPill = false,
  onChange,
  className = '',
}: Props) {
  return (
    <div
      className={`flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange('all')}
        className={`${pillBase} ${pillClass(active === 'all')}`}
      >
        All
      </button>
      {showFeaturedPill ? (
        <button
          type="button"
          onClick={() => onChange('featured')}
          className={`${pillBase} ${pillClass(active === 'featured')}`}
        >
          {featuredTabLabel}
        </button>
      ) : null}
      {showComboPill ? (
        <button
          type="button"
          onClick={() => onChange('combos')}
          className={`${pillBase} ${pillClass(active === 'combos')}`}
        >
          {comboTabLabel}
        </button>
      ) : null}
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          onClick={() => onChange(category.id)}
          className={`${pillBase} ${pillClass(active === category.id)}`}
        >
          {category.name}
        </button>
      ))}
    </div>
  );
}