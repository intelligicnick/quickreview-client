import { api } from './api';

export const MENU_BUNDLE_MAX_LINES = 12;
export const MENU_BUNDLE_MIN_LINES = 2;

export type MenuComboDiscountType = 'percent' | 'inr';

export type MenuComboLine = {
  itemId: string;
  variantId: string | null;
  name: string;
  variantLabel: string | null;
  unitPriceInr: number;
  imageUrl?: string | null;
};

export type MenuCombo = {
  id: string;
  name: string;
  description: string | null;
  lines: MenuComboLine[];
  subtotalInr: number;
  discountType: MenuComboDiscountType;
  discountValue: number;
  comboPriceInr: number;
  savingsInr: number;
  isAvailable: boolean;
  sortOrder: number;
};

export type MenuComboLineInput = {
  itemId: string;
  variantId?: string | null;
};

export function comboPricePreview(
  subtotalInr: number,
  discountType: MenuComboDiscountType,
  discountValue: number,
): number {
  const sub = Math.max(0, Math.round(subtotalInr));
  if (discountType === 'percent') {
    const pct = Math.min(100, Math.max(0, discountValue));
    return Math.max(0, Math.round(sub * (1 - pct / 100)));
  }
  return Math.max(0, sub - Math.round(discountValue));
}

export async function createMenuCombo(
  locationId: string,
  body: {
    name: string;
    description?: string;
    lines: MenuComboLineInput[];
    discountType: MenuComboDiscountType;
    discountValue: number;
    isAvailable?: boolean;
  },
): Promise<MenuCombo> {
  return api(`/api/locations/${locationId}/quickmenu/combos`, {
    method: 'POST',
    body,
  });
}

export async function updateMenuCombo(
  locationId: string,
  comboId: string,
  body: Partial<{
    name: string;
    description: string | null;
    lines: MenuComboLineInput[];
    discountType: MenuComboDiscountType;
    discountValue: number;
    isAvailable: boolean;
  }>,
): Promise<MenuCombo> {
  return api(`/api/locations/${locationId}/quickmenu/combos/${comboId}`, {
    method: 'PATCH',
    body,
  });
}

export async function deleteMenuCombo(locationId: string, comboId: string): Promise<void> {
  await api(`/api/locations/${locationId}/quickmenu/combos/${comboId}`, {
    method: 'DELETE',
  });
}