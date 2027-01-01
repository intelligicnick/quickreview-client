import { formatInr } from './menu-pricing';

export type MenuCartExtra = { id: string; name: string; priceInr: number };

export type MenuCartLine = {
  key: string;
  itemId: string;
  variantId: string | null;
  variantLabel: string | null;
  name: string;
  priceInr: number;
  qty: number;
  selectedExtras?: MenuCartExtra[];
  /** Set when the line is a two-dish combo bundle. */
  comboId?: string;
  comboDetail?: string;
};

export function menuCartStorageKey(slug: string, variant: 'guest' | 'merchant' | 'preview' = 'guest') {
  if (variant === 'guest') return `quickcommerce-cart:${slug}`;
  if (variant === 'merchant') return `quickcommerce-cart:${slug}:merchant`;
  return `quickcommerce-cart:${slug}:preview`;
}

export function loadMenuCart(storageKey: string): MenuCartLine[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MenuCartLine[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMenuCart(storageKey: string, lines: MenuCartLine[]) {
  localStorage.setItem(storageKey, JSON.stringify(lines));
}

export function cartLineKey(itemId: string, variantId: string | null, extraIds?: string[]) {
  const base = variantId ? `${itemId}:${variantId}` : itemId;
  if (!extraIds?.length) return base;
  return `${base}:x:${[...extraIds].sort().join(',')}`;
}

export function cartTotalInr(lines: MenuCartLine[]): number {
  return lines.reduce((sum, line) => sum + line.priceInr * line.qty, 0);
}

export function cartQtyForItem(storageKey: string, itemId: string): number {
  return loadMenuCart(storageKey)
    .filter((line) => line.itemId === itemId)
    .reduce((sum, line) => sum + line.qty, 0);
}

export function decrementItemQty(storageKey: string, itemId: string): MenuCartLine[] {
  const lines = loadMenuCart(storageKey);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!;
    if (line.itemId !== itemId) continue;
    if (line.qty <= 1) return lines.filter((_, idx) => idx !== i);
    return lines.map((row, idx) => (idx === i ? { ...row, qty: row.qty - 1 } : row));
  }
  return lines;
}

export function formatCartLineDetail(line: MenuCartLine): string {
  const extras = line.selectedExtras?.length
    ? `, ${line.selectedExtras.map((e) => (e.priceInr > 0 ? `${e.name} +${formatInr(e.priceInr)}` : e.name)).join(', ')}`
    : '';
  const size = line.comboDetail || line.variantLabel || '';
  const prefix = size ? `${size}${extras}` : extras.replace(/^, /, '');
  return prefix;
}

export function formatMenuOrderMessage(
  locationName: string,
  lines: MenuCartLine[],
  note?: string,
  guestMobile?: string,
): string {
  const rows = lines.map((line) => {
    const detail = formatCartLineDetail(line);
    const label = detail ? `${line.name} (${detail})` : line.name;
    return `• ${label} × ${line.qty} — ${formatInr(line.priceInr * line.qty)}`;
  });
  const parts = [
    `Hello, I'd like to place an order from ${locationName}.`,
    ...(guestMobile?.trim() ? [`My mobile: ${guestMobile.trim()}`] : []),
    '',
    ...rows,
    '',
    `Total: ${formatInr(cartTotalInr(lines))}`,
  ];
  const trimmed = note?.trim();
  if (trimmed) parts.push('', `Note: ${trimmed}`);
  return parts.join('\n');
}