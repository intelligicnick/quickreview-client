import { api, getAccessToken } from './api';

// The API allows 20 requests a minute per endpoint, and several parts of the shell read this one.
const recent = new Map<string, { at: number; request: Promise<unknown> }>();

/** Plan access for a location. Shares in-flight reads; `maxAgeMs` also accepts a recent result. */
export function loadLocationBilling<T>(locationId: string, maxAgeMs = 0): Promise<T> {
  const key = `${getAccessToken()}:${locationId}`;
  const hit = recent.get(key);
  if (hit && (hit.at === Infinity || Date.now() - hit.at < maxAgeMs)) return hit.request as Promise<T>;
  const entry = { at: Infinity, request: api<T>(`/api/billing/locations/${locationId}`) as Promise<unknown> };
  recent.clear();
  recent.set(key, entry);
  entry.request.then(() => { entry.at = Date.now(); }, () => { if (recent.get(key) === entry) recent.delete(key); });
  return entry.request as Promise<T>;
}
