import { formatInr } from './menu-pricing';

export type MenuCartLine = {
  key: string;
  itemId: string;
  variantId: string | null;
  variantLabel: string | null;
  name: string;
  priceInr: number;
  qty: number;
  /** Set when the line is a two-dish combo bundle. */
  comboId?: string;
  comboDetail?: string;
};

function storageKey(slug: string) {
  return `quickcommerce-cart:${slug}`;
}

export function loadMenuCart(slug: string): MenuCartLine[] {
  try {
    const raw = localStorage.getItem(storageKey(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MenuCartLine[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMenuCart(slug: string, lines: MenuCartLine[]) {
  localStorage.setItem(storageKey(slug), JSON.stringify(lines));
}

export function cartLineKey(itemId: string, variantId: string | null) {
  return variantId ? `${itemId}:${variantId}` : itemId;
}

export function cartTotalInr(lines: MenuCartLine[]): number {
  return lines.reduce((sum, line) => sum + line.priceInr * line.qty, 0);
}

export function formatMenuOrderMessage(
  locationName: string,
  lines: MenuCartLine[],
  note?: string,
  guestMobile?: string,
): string {
  const rows = lines.map((line) => {
    const label = line.variantLabel ? `${line.name} (${line.variantLabel})` : line.name;
    const detail = line.comboDetail ? `\n  ${line.comboDetail}` : '';
    return `• ${label} × ${line.qty} — ${formatInr(line.priceInr * line.qty)}${detail}`;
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