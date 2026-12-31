import { api } from '../api';
import type { CrmState } from './types';
import { emptyState, loadState, migrateState, persistKey } from './store';

const SAVE_DEBOUNCE_MS = 600;

export function isServerBackedWorkspace(workspaceId: string, businessId: string | undefined): boolean {
  return Boolean(businessId && workspaceId === businessId);
}

export async function fetchCrmState(businessId: string): Promise<CrmState> {
  const remote = await api<CrmState>(`/api/businesses/${businessId}/crm`);
  const state = { ...emptyState(), ...remote };
  migrateState(state);
  return state;
}

export async function pushCrmState(businessId: string, state: CrmState): Promise<void> {
  await api(`/api/businesses/${businessId}/crm`, { method: 'PUT', body: state });
}

export async function importCrmOnce(businessId: string, local: CrmState): Promise<CrmState | null> {
  try {
    const res = await api<{ imported: boolean; state: CrmState }>(
      `/api/businesses/${businessId}/crm/import`,
      { method: 'POST', body: { state: local } },
    );
    if (res.imported) {
      localStorage.removeItem(persistKey(businessId));
      migrateState(res.state);
      return res.state;
    }
    return null;
  } catch {
    return null;
  }
}

export function createDebouncedSave(businessId: string, onResult?: (ok: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: CrmState | null = null;
  let inFlight: Promise<void> = Promise.resolve();

  function flush(): Promise<void> {
    if (timer) clearTimeout(timer);
    const snapshot = pending;
    pending = null;
    timer = null;
    if (!snapshot) return inFlight;
    // Saves run one after another so an older snapshot never lands last.
    inFlight = inFlight.catch(() => undefined).then(() => pushCrmState(businessId, snapshot)).then(
      () => onResult?.(true),
      (err) => {
        pending ??= snapshot;
        onResult?.(false);
        throw err;
      },
    );
    inFlight.catch(() => undefined);
    return inFlight;
  }

  return {
    schedule(state: CrmState) {
      pending = state;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void flush().catch(() => undefined), SAVE_DEBOUNCE_MS);
    },
    flush,
  };
}

export function loadLocalFallback(workspaceId: string): CrmState {
  return loadState(workspaceId);
}