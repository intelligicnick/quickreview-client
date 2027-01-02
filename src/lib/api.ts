import { hasSessionHint } from './session-hint';
import type { ApiFailure, ApiSuccess } from './types';

const BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

/** Keep /api photos on this origin. Helmet CORP blocks embedding API-host images on the merchant site. */
export function mediaSrc(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('blob:') || url.startsWith('data:')) return url;
  try {
    const parsed = new URL(url, typeof location === 'undefined' ? 'http://localhost' : location.origin);
    if (parsed.pathname.startsWith('/api/')) return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
  return url;
}

/** Local APP_URL often points at :5173 while Vite is on :5174. Guest links must follow the tab. */
export function guestPublicUrl(url: string): string {
  if (!url || typeof location === 'undefined') return url;
  try {
    const parsed = new URL(url, location.origin);
    const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (local && parsed.origin !== location.origin) {
      return `${location.origin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    return url;
  }
  return url;
}

function rewriteGuestUrls(value: unknown): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) rewriteGuestUrls(item);
    return;
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    const item = obj[key];
    if ((key === 'publicUrl' || key === 'claimUrl' || key === 'targetUrl') && typeof item === 'string') {
      obj[key] = guestPublicUrl(item);
    } else {
      rewriteGuestUrls(item);
    }
  }
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  auth?: boolean;
  retry?: boolean;
  keepalive?: boolean;
};

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, retry = true } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(`${BASE}${path}`, {
    method,
    keepalive: options.keepalive,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (await shouldRetryAfterRefresh(response.status, path, auth && retry)) {
    return api<T>(path, { ...options, retry: false });
  }

  let payload: ApiSuccess<T> | ApiFailure | undefined;
  try {
    payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  } catch {
    payload = undefined;
  }

  if (!response.ok || !payload || payload.success === false) {
    const message = payload && payload.success === false ? payload.error.message : response.statusText;
    const code = payload && payload.success === false ? payload.error.code : 'REQUEST_FAILED';
    throw new ApiError(message, response.status, code);
  }

  rewriteGuestUrls(payload.data);
  return payload.data;
}

export async function apiForm<T>(path: string, form: FormData, options: { method?: string; retry?: boolean } = {}): Promise<T> {
  const retry = options.retry ?? true;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(`${BASE}${path}`, {
    method: options.method ?? 'POST',
    headers,
    credentials: 'include',
    body: form,
  });

  // Photo uploads used to fail with "Unauthorized" after the access token expired,
  // while JSON calls recovered through refresh. Retry FormData the same way.
  if (await shouldRetryAfterRefresh(response.status, path, retry)) {
    return apiForm<T>(path, form, { ...options, retry: false });
  }

  let payload: ApiSuccess<T> | ApiFailure | undefined;
  try {
    payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  } catch {
    payload = undefined;
  }

  if (!response.ok || !payload || payload.success === false) {
    const message = payload && payload.success === false ? payload.error.message : response.statusText;
    const code = payload && payload.success === false ? payload.error.code : 'REQUEST_FAILED';
    throw new ApiError(message, response.status, code);
  }

  rewriteGuestUrls(payload.data);
  return payload.data;
}

export async function apiBlob(path: string, retry = true): Promise<Blob> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers,
  });
  if (await shouldRetryAfterRefresh(response.status, path, retry)) {
    return apiBlob(path, false);
  }
  if (!response.ok) {
    throw new ApiError(response.statusText, response.status, 'REQUEST_FAILED');
  }
  return response.blob();
}

async function shouldRetryAfterRefresh(status: number, path: string, retry: boolean): Promise<boolean> {
  if (status !== 401 || !retry || path === '/api/auth/refresh') return false;
  if (!accessToken && !hasSessionHint()) {
    // Guest on marketing/auth pages — do not probe refresh (avoids 401 noise).
    return false;
  }
  return tryRefresh();
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshOnce(timeoutMs: number): Promise<boolean> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${BASE}/api/auth/refresh`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        credentials: 'include',
        body: '{}',
        signal: controller.signal,
      });

      let payload: ApiSuccess<{ accessToken: string }> | ApiFailure | undefined;
      try {
        payload = (await response.json()) as ApiSuccess<{ accessToken: string }> | ApiFailure;
      } catch {
        payload = undefined;
      }

      if (response.status === 429) {
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        continue;
      }

      if (!response.ok || !payload || payload.success === false) {
        setAccessToken(null);
        return false;
      }

      setAccessToken(payload.data.accessToken);
      return true;
    } catch {
      setAccessToken(null);
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
  return Boolean(accessToken);
}

export function tryRefresh(timeoutMs = 6000): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = refreshOnce(timeoutMs).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}
