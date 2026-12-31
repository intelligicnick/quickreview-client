type Copy = {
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
  tabs: { id: string; label: string; enabled: boolean }[];
};

/** Replaces "product" and "dish" wording with "item". */
export function itemWording(text: string): string {
  return text
    .replace(/\b(P|p)roduct(s?)\b/g, (_, p: string, s: string) => `${p === 'P' ? 'I' : 'i'}tem${s}`)
    .replace(/\b(D|d)ish(es)?\b/g, (_, d: string, es?: string) => `${d === 'D' ? 'I' : 'i'}tem${es ? 's' : ''}`);
}

/** Name of the whole catalogue, e.g. for "Share catalogue". */
export function catalogName(name: string): string {
  return /^products?$/i.test(name.trim()) ? 'Catalogue' : name;
}

export function normalizeCatalogCopy<T extends Copy>(copy: T): T {
  return {
    ...copy,
    productName: catalogName(copy.productName),
    pageTitle: catalogName(copy.pageTitle),
    moduleSubtitle: itemWording(copy.moduleSubtitle ?? ''),
    itemLabel: itemWording(copy.itemLabel),
    itemLabelPlural: itemWording(copy.itemLabelPlural),
    addItem: itemWording(copy.addItem),
    emptyHint: itemWording(copy.emptyHint),
    tabs: copy.tabs.map((tab) => ({ ...tab, label: itemWording(tab.label) })),
  };
}

export const formatCount = (n: number) => n.toLocaleString('en-IN');

export function countLabel(n: number, one: string, many: string) {
  return `${formatCount(n)} ${(n === 1 ? one : many).toLowerCase()}`;
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
