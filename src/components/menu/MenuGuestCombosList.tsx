import { Layers } from 'lucide-react';
import type { MenuCombo } from '../../lib/menu-combos';
import type { CatalogGuestLayout } from '../../lib/catalog-guest-layout';
import {
  featuredTileCardClass,
  featuredTileScrollerClass,
} from '../../lib/catalog-guest-layout';
import { MenuGuestComboCard } from './MenuGuestComboCard';
import type { MenuImagePlaceholder } from './MenuItemImageCarousel';

type Props = {
  combos: MenuCombo[];
  title: string;
  slug: string;
  cartEnabled: boolean;
  layout: CatalogGuestLayout;
  revision: number;
  onCartBump: () => void;
  /** `page` = guest menu; `preview` = merchant phone frame */
  variant?: 'page' | 'preview';
  imagePlaceholder?: MenuImagePlaceholder;
};

export function MenuGuestCombosList({
  combos,
  title,
  slug,
  cartEnabled,
  layout,
  revision,
  onCartBump,
  variant = 'page',
  imagePlaceholder = 'food',
}: Props) {
  if (combos.length === 0) return null;

  const listClass =
    layout === 'tile'
      ? featuredTileScrollerClass
      : variant === 'preview'
        ? 'mt-2 space-y-2'
        : 'mt-3 space-y-3';

  const Heading = variant === 'preview' ? 'h3' : 'h2';
  const headingClass =
    variant === 'preview'
      ? 'flex items-center gap-1.5 text-sm font-bold text-brand'
      : 'flex items-center gap-2 border-b border-line pb-2 text-lg font-bold';

  return (
    <section className={variant === 'preview' ? 'mt-4' : undefined}>
      <Heading className={headingClass}>
        <Layers className={variant === 'preview' ? 'h-4 w-4' : 'h-5 w-5 text-brand'} aria-hidden />
        {title}
      </Heading>
      <ul className={listClass}>
        {combos.map((combo) => (
          <li key={combo.id} className={layout === 'tile' ? featuredTileCardClass : undefined}>
            <MenuGuestComboCard
              combo={combo}
              slug={slug}
              cartEnabled={cartEnabled}
              layout={layout}
              revision={revision}
              onCartBump={onCartBump}
              imagePlaceholder={imagePlaceholder}
              compact={variant === 'preview'}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}