export type CatalogTabLike = { id: string; label: string; enabled?: boolean };

/** Bundles tab for multi-item deals (Combos, Packages) — not grocery “Categories”. */
export function catalogBundlesTabIsCombos(tabs: CatalogTabLike[] | undefined): boolean {
  const tab = tabs?.find((t) => t.id === 'bundles');
  if (!tab || tab.enabled === false) return false;
  return /combo|package/i.test(tab.label);
}

export function catalogBundlesTabLabel(tabs: CatalogTabLike[] | undefined, fallback = 'Combos'): string {
  return tabs?.find((t) => t.id === 'bundles')?.label ?? fallback;
}