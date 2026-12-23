import type { MenuCatalogPillId } from '../components/menu/MenuCatalogCategoryPills';

/** “All” browse with room for one promo strip (not search, not a category pill). */
export function guestPromoAllBrowse(opts: {
  searchActive: boolean;
  pill: MenuCatalogPillId;
  guestBrowse: boolean;
  categoryId: string | 'all';
}): boolean {
  if (opts.searchActive || opts.pill !== 'all') return false;
  if (opts.guestBrowse && opts.categoryId !== 'all') return false;
  return true;
}

/** Combos strip on the Combos pill (full menu still loads below). */
export function showGuestCombosBlock(
  comboCount: number,
  pill: MenuCatalogPillId,
  searchActive: boolean,
): boolean {
  return comboCount > 0 && !searchActive && pill === 'combos';
}

/** Today’s Special on All (default) and Featured pill — not on Combos. */
export function showGuestFeaturedBlock(
  featuredCount: number,
  pill: MenuCatalogPillId,
  searchActive: boolean,
  promoAllBrowse: boolean,
): boolean {
  if (featuredCount === 0 || searchActive || pill === 'combos') return false;
  if (pill === 'featured') return true;
  if (promoAllBrowse) return true;
  return false;
}