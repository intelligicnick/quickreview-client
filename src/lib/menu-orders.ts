import { api } from './api';
import type { MenuCartLine } from './menu-guest-cart';

export type MenuOrderStatus = 'new' | 'accepted' | 'ready' | 'completed' | 'cancelled';

export type MenuOrderLine = {
  itemId: string;
  variantId: string | null;
  variantLabel: string | null;
  name: string;
  priceInr: number;
  qty: number;
  comboId?: string | null;
  comboDetail?: string | null;
};

export type MenuOrder = {
  id: string;
  locationId: string;
  status: MenuOrderStatus;
  guestMobile: string | null;
  note: string | null;
  totalInr: number;
  lines: MenuOrderLine[];
  crmQuotationId: string | null;
  crmSaleId: string | null;
  createdAt: string;
  updatedAt: string;
};

export const MENU_ORDER_STATUS_LABEL: Record<MenuOrderStatus, string> = {
  new: 'New',
  accepted: 'Accepted',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const MENU_ORDER_NEXT_STATUS: Partial<Record<MenuOrderStatus, MenuOrderStatus>> = {
  new: 'accepted',
  accepted: 'ready',
  ready: 'completed',
};

export function cartLinesToOrderPayload(lines: MenuCartLine[]) {
  return lines.map((line) => ({
    itemId: line.itemId,
    variantId: line.variantId,
    variantLabel: line.variantLabel,
    name: line.name,
    priceInr: line.priceInr,
    qty: line.qty,
    comboId: line.comboId ?? null,
    comboDetail: line.comboDetail ?? null,
  }));
}

export async function submitPublicMenuOrder(
  slug: string,
  input: {
    lines: MenuCartLine[];
    note?: string;
    guestMobile?: string;
    tableToken?: string;
    guestSessionKey?: string;
    idempotencyKey?: string;
  },
): Promise<MenuOrder & { guestSessionKey?: string }> {
  return api(`/api/public/menu/${encodeURIComponent(slug)}/orders`, {
    method: 'POST',
    auth: false,
    body: {
      lines: cartLinesToOrderPayload(input.lines),
      note: input.note,
      guestMobile: input.guestMobile,
      tableToken: input.tableToken,
      guestSessionKey: input.guestSessionKey,
      idempotencyKey: input.idempotencyKey,
    },
  });
}

export async function fetchMenuOrders(locationId: string): Promise<MenuOrder[]> {
  return api<MenuOrder[]>(`/api/locations/${locationId}/quickmenu/orders`);
}

export async function updateMenuOrderStatus(
  locationId: string,
  orderId: string,
  status: MenuOrderStatus,
): Promise<MenuOrder> {
  return api<MenuOrder>(`/api/locations/${locationId}/quickmenu/orders/${orderId}`, {
    method: 'PATCH',
    body: { status },
  });
}

export async function createCrmSaleFromMenuOrder(
  locationId: string,
  orderId: string,
): Promise<{ saleId: string; customerId: string | null; reused: boolean }> {
  return api(`/api/locations/${locationId}/quickmenu/orders/${orderId}/crm-sale`, {
    method: 'POST',
  });
}