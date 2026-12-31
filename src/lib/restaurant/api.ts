import { api } from '../api';

export type RestaurantSuiteStatus = {
  active: boolean;
  modules: Record<string, boolean>;
  settings: Record<string, unknown>;
  locationId: string;
  businessId: string;
  usageGuide?: string;
};

export type LiveTableCard = {
  id: string;
  label: string;
  capacity: number;
  floorStatus: string;
  billingEnabled: boolean;
  sessionId: string | null;
  billInr: number;
  activeOrderCount: number;
  occupancyMinutes: number;
};

export function fetchRestaurantStatus(locationId: string) {
  return api<RestaurantSuiteStatus>(`/api/locations/${locationId}/restaurant/status`);
}

export function fetchLiveTables(locationId: string) {
  return api<LiveTableCard[]>(`/api/locations/${locationId}/restaurant/live-tables`);
}

export function fetchRestaurantTables(locationId: string) {
  return api<Array<{ id: string; label: string; capacity: number; qrToken: string; guestMenuUrl?: string }>>(
    `/api/locations/${locationId}/restaurant/tables`,
  );
}

export function createRestaurantTable(
  locationId: string,
  body: { label: string; capacity?: number },
) {
  return api(`/api/locations/${locationId}/restaurant/tables`, {
    method: 'POST',
    body,
  });
}

export function rotateRestaurantTableToken(locationId: string, tableId: string) {
  return api(`/api/locations/${locationId}/restaurant/tables/${tableId}/rotate-token`, {
    method: 'POST',
  });
}

export function setRestaurantModule(
  locationId: string,
  moduleId: string,
  enabled: boolean,
) {
  return api<{ ok: boolean; modules?: Record<string, boolean>; reason?: string }>(`/api/locations/${locationId}/restaurant/modules/${moduleId}`, {
    method: 'PATCH',
    body: { enabled },
  });
}

export function fetchPublicTableContext(slug: string, tableToken: string) {
  return api<{
    ok: boolean;
    assistanceEnabled?: boolean;
    table?: { label: string };
    locationName?: string;
  }>(
    `/api/public/menu/${encodeURIComponent(slug)}/restaurant/table-context?t=${encodeURIComponent(tableToken)}`,
    { auth: false },
  );
}
export type AssistanceRequest = {
  id: string;
  tableId: string;
  requestType: string;
  customText: string | null;
  createdAt: string;
};

export function fetchPendingAssistance(locationId: string) {
  return api<AssistanceRequest[]>(`/api/locations/${locationId}/restaurant/assistance/pending`);
}

export function completeAssistance(locationId: string, id: string) {
  return api(`/api/locations/${locationId}/restaurant/assistance/${id}`, {
    method: 'PATCH', body: { status: 'completed' },
  });
}
