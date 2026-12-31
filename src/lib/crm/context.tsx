import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../auth';
import { useLocationContext } from '../location-context';
import { api } from '../api';
import type { CommerceCategory } from './commerce-sync';
import { seedDemoIfEmpty } from './demo-seed';
import {
  createDebouncedSave,
  fetchCrmState,
  importCrmOnce,
  isServerBackedWorkspace,
  loadLocalFallback,
} from './server-sync';
import * as store from './store';
import type {
  CatalogItem,
  CrmProfile,
  CrmState,
  Customer,
  DealStage,
  FollowUp,
  Quotation,
  QuotationLine,
} from './types';

type CrmContextValue = {
  workspaceId: string;
  state: CrmState;
  ready: boolean;
  /** The server copy could not be loaded. */
  loadFailed: boolean;
  reload: () => void;
  saveFailed: boolean;
  /** Saves pending changes now; rejects when the save fails. */
  saveNow: () => Promise<void>;
  serverBacked: boolean;
  setProfile: (profile: CrmProfile) => void;
  addCustomer: (input: Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'status'> & { status?: DealStage }) => Customer;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  addFollowUp: (input: { customerId: string; dueAt: string; reason: string }) => FollowUp;
  completeFollowUp: (id: string) => void;
  rescheduleFollowUp: (id: string, dueAt: string) => void;
  addNote: (customerId: string, text: string) => void;
  logCall: (customerId: string) => void;
  addCatalogItem: (item: Omit<CatalogItem, 'id'>) => CatalogItem;
  createQuotation: (input: { customerId: string; lines: QuotationLine[]; discount: number }) => Quotation;
  updateDocument: (
    documentId: string,
    input: { customerId: string; lines: QuotationLine[]; discount: number },
  ) => Quotation | null;
  createSale: (input: {
    customerId: string;
    title: string;
    amount: number;
    expectedDate?: string;
    stage?: DealStage;
  }) => void;
  setDealStage: (saleId: string, stage: DealStage) => void;
  recordPayment: (input: { saleId: string; amount: number; note?: string }) => void;
  convertQuotationToInvoice: (quotationId: string) => Quotation | null;
  markInvoicePaid: (invoiceId: string) => void;
  reopenInvoice: (invoiceId: string) => void;
  syncCommerce: () => Promise<{ ok: true; added: number; updated: number } | { ok: false; error: string }>;
  commerceSyncing: boolean;
  customerById: (id: string) => Customer | undefined;
  persist: () => void;
};

const CrmContext = createContext<CrmContextValue | null>(null);

function workspaceFromLocation(businessId: string | undefined, userId: string | undefined): string {
  return businessId || userId || 'local';
}

export function CrmProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { selected } = useLocationContext();
  const businessId = selected?.businessId;
  const workspaceId = workspaceFromLocation(businessId, user?.id);
  const serverBacked = isServerBackedWorkspace(workspaceId, businessId);
  const [state, setState] = useState<CrmState>(() => store.emptyState());
  // Tied to the workspace so a switch never exposes the previous workspace's state.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const ready = loadedFor === workspaceId;
  const [commerceSyncing, setCommerceSyncing] = useState(false);
  const debouncedSave = useRef<ReturnType<typeof createDebouncedSave> | null>(null);
  const latest = useRef(state);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const commit = useCallback((next: CrmState) => {
    latest.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    setSaveFailed(false);
    if (serverBacked && businessId) {
      debouncedSave.current = createDebouncedSave(businessId, (ok) => setSaveFailed(!ok));
    } else {
      debouncedSave.current = null;
    }
  }, [serverBacked, businessId]);

  useEffect(() => {
    let cancelled = false;
    setLoadedFor(null);
    setLoadFailed(false);

    async function load() {
      if (serverBacked && businessId) {
        try {
          const remote = await fetchCrmState(businessId);
          const local = loadLocalFallback(businessId);
          const hasLocal =
            local.profile !== null ||
            local.customers.length > 0 ||
            local.followUps.length > 0 ||
            local.catalog.length > 0;
          const remoteEmpty =
            remote.profile === null &&
            remote.customers.length === 0 &&
            remote.followUps.length === 0 &&
            remote.catalog.length === 0;
          if (hasLocal && remoteEmpty) {
            const imported = await importCrmOnce(businessId, local);
            if (!cancelled) commit(imported ?? remote);
          } else if (!cancelled) {
            commit(remote);
          }
        } catch {
          if (!cancelled) {
            commit(loadLocalFallback(workspaceId));
            setLoadFailed(true);
          }
        }
      } else {
        commit(loadLocalFallback(workspaceId));
      }
      if (!cancelled) setLoadedFor(workspaceId);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [workspaceId, serverBacked, businessId, attempt, commit]);

  const persist = useCallback(() => {
    if (serverBacked && businessId && debouncedSave.current) {
      void debouncedSave.current.flush().catch(() => undefined);
    } else {
      store.saveState(workspaceId, state);
    }
  }, [workspaceId, state, serverBacked, businessId]);

  // Never write an empty fallback over server data that failed to load.
  const blocked = loadFailed && !state.profile?.onboardedAt;

  useEffect(() => {
    if (!ready || blocked) return;
    if (serverBacked && debouncedSave.current) {
      debouncedSave.current.schedule(state);
    } else {
      store.saveState(workspaceId, state);
    }
  }, [state, workspaceId, ready, serverBacked, blocked]);

  const saveNow = useCallback(async () => {
    if (serverBacked && debouncedSave.current) {
      debouncedSave.current.schedule(latest.current);
      await debouncedSave.current.flush();
    } else {
      store.saveState(workspaceId, latest.current);
    }
  }, [workspaceId, serverBacked]);

  // Applied eagerly so callers always receive the created record.
  const mutate = useCallback(<T,>(fn: (draft: CrmState) => T): T => {
    const draft = structuredClone(latest.current);
    const result = fn(draft);
    commit(draft);
    return result;
  }, [commit]);

  const syncCommerce = useCallback(async () => {
    if (!selected?.id) {
      return { ok: false as const, error: 'Select a location in the menu bar first.' };
    }
    setCommerceSyncing(true);
    try {
      const hub = await api<{ categories: CommerceCategory[] }>(`/api/locations/${selected.id}/quickmenu`);
      let added = 0;
      let updated = 0;
      mutate((s) => {
        const r = store.syncCommerceCatalog(s, hub.categories ?? [], selected.id);
        added = r.added;
        updated = r.updated;
      });
      return { ok: true as const, added, updated };
    } catch {
      return { ok: false as const, error: 'Could not load QuickPick. Open QuickPick once to set up.' };
    } finally {
      setCommerceSyncing(false);
    }
  }, [selected?.id, mutate]);

  useEffect(() => {
    if (!ready || !selected?.id || !state.profile?.onboardedAt) return;
    if (state.commerceSync?.locationId === selected.id && state.commerceSync.itemCount > 0) return;
    void syncCommerce();
  }, [ready, selected?.id, state.profile?.onboardedAt, state.commerceSync?.locationId, state.commerceSync?.itemCount, syncCommerce]);

  const value = useMemo<CrmContextValue>(
    () => ({
      workspaceId,
      serverBacked,
      state,
      ready,
      loadFailed,
      reload,
      saveFailed,
      saveNow,
      persist,
      setProfile: (profile) =>
        mutate((s) => {
          store.setProfile(s, profile);
          if (s.customers.length === 0) seedDemoIfEmpty(s);
        }),
      addCustomer: (input) => mutate((s) => store.addCustomer(s, input)),
      updateCustomer: (id, patch) => mutate((s) => store.updateCustomer(s, id, patch)),
      addFollowUp: (input) => mutate((s) => store.addFollowUp(s, input)),
      completeFollowUp: (id) => mutate((s) => store.completeFollowUp(s, id)),
      rescheduleFollowUp: (id, dueAt) => mutate((s) => store.rescheduleFollowUp(s, id, dueAt)),
      addNote: (customerId, text) => mutate((s) => store.addNote(s, customerId, text)),
      logCall: (customerId) => mutate((s) => store.logCall(s, customerId)),
      addCatalogItem: (item) => mutate((s) => store.addCatalogItem(s, item)),
      createQuotation: (input) => mutate((s) => store.createQuotation(s, input)),
      updateDocument: (documentId, input) => mutate((s) => store.updateDocument(s, documentId, input)),
      createSale: (input) => mutate((s) => store.createSale(s, input)),
      setDealStage: (saleId, stage) => mutate((s) => store.setDealStage(s, saleId, stage)),
      recordPayment: (input) => mutate((s) => store.recordPayment(s, input)),
      convertQuotationToInvoice: (quotationId) => mutate((s) => store.convertQuotationToInvoice(s, quotationId)),
      markInvoicePaid: (invoiceId) => mutate((s) => store.markInvoicePaid(s, invoiceId)),
      reopenInvoice: (invoiceId) => mutate((s) => store.reopenInvoice(s, invoiceId)),
      syncCommerce,
      commerceSyncing,
      customerById: (id) => state.customers.find((c) => c.id === id),
    }),
    [workspaceId, serverBacked, state, ready, loadFailed, reload, saveFailed, saveNow, mutate, persist, syncCommerce, commerceSyncing],
  );

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>;
}

export function useCrm(): CrmContextValue {
  const ctx = useContext(CrmContext);
  if (!ctx) throw new Error('useCrm requires CrmProvider');
  return ctx;
}