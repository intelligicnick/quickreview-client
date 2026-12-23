import type { ReactNode } from 'react';
import type { CatalogGuestLayout } from '../../lib/catalog-guest-layout';

type CategoryRow = {
  id: string;
  name: string;
  items: unknown[];
};

type Props = {
  title: string;
  categories: CategoryRow[];
  layout: CatalogGuestLayout;
  listClass: string;
  showCategoryHeadings: boolean;
  renderItem: (category: CategoryRow, item: CategoryRow['items'][number]) => ReactNode;
};

export function MenuGuestUnavailableSection({
  title,
  categories,
  layout,
  listClass,
  showCategoryHeadings,
  renderItem,
}: Props) {
  const itemCount = categories.reduce((n, category) => n + category.items.length, 0);
  if (itemCount === 0) return null;

  return (
    <section className="border-t border-line pt-6">
      <h2 className="text-lg font-bold text-muted">{title}</h2>
      <div className={layout === 'tile' ? 'mt-3 space-y-5' : 'mt-3 space-y-6'}>
        {categories.map((category) => (
          <div key={category.id}>
            {showCategoryHeadings && categories.length > 1 ? (
              <h3 className="mb-2 text-sm font-semibold text-muted">{category.name}</h3>
            ) : null}
            <ul className={listClass}>
              {category.items.map((item) => (
                <li key={(item as { id: string }).id}>{renderItem(category, item)}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}