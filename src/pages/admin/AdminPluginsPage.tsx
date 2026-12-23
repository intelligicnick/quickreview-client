import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../../components/admin/PageHeader';
import { Sheet } from '../../components/admin/ui/Sheet';
import { api, ApiError } from '../../lib/api';

type HandlerMeta = {
  id: string;
  name: string;
  description: string;
  supportedSurfaces: string[];
};

type Catalog = {
  triggers: { id: string; label: string }[];
  actions: { id: string; label: string }[];
  placements: { id: string; label: string }[];
};

type AdminPlugin = {
  id: string;
  slug: string;
  handlerId: string;
  name: string;
  shortDescription: string;
  longDescription: string | null;
  listing: {
    category: string;
    iconUrl?: string | null;
    version?: string;
    developer?: string;
    screenshotUrls?: string[];
    requiredPermissions?: string[];
    configSchema?: unknown;
    functionDefinition?: { triggerId: string; actionId: string; placementId: string };
    pricing?: { kind: string };
  };
  publicationStatus: string;
  globallyDisabled: boolean;
  sortOrder: number;
  installationCount: number;
};

type Draft = {
  slug: string;
  handlerId: string;
  name: string;
  shortDescription: string;
  longDescription: string;
  category: string;
  iconUrl: string;
  version: string;
  triggerId: string;
  actionId: string;
  placementId: string;
  sortOrder: string;
};

const emptyDraft = (handlerId = ''): Draft => ({
  slug: '',
  handlerId,
  name: '',
  shortDescription: '',
  longDescription: '',
  category: 'General',
  iconUrl: '',
  version: '1.0.0',
  triggerId: '',
  actionId: '',
  placementId: '',
  sortOrder: '0',
});

function draftFromRow(row: AdminPlugin): Draft {
  const fn = row.listing.functionDefinition;
  return {
    slug: row.slug,
    handlerId: row.handlerId,
    name: row.name,
    shortDescription: row.shortDescription,
    longDescription: row.longDescription ?? '',
    category: row.listing.category ?? 'General',
    iconUrl: row.listing.iconUrl ?? '',
    version: row.listing.version ?? '1.0.0',
    triggerId: fn?.triggerId ?? '',
    actionId: fn?.actionId ?? '',
    placementId: fn?.placementId ?? '',
    sortOrder: String(row.sortOrder),
  };
}

function buildListing(draft: Draft, catalog: Catalog | null) {
  const listing: AdminPlugin['listing'] = {
    category: draft.category.trim() || 'General',
    iconUrl: draft.iconUrl.trim() || null,
    version: draft.version.trim() || '1.0.0',
    developer: 'QuickReview',
    screenshotUrls: [],
    requiredPermissions: [],
    pricing: { kind: 'free' },
  };
  if (draft.triggerId && draft.actionId && draft.placementId && catalog) {
    listing.functionDefinition = {
      triggerId: draft.triggerId,
      actionId: draft.actionId,
      placementId: draft.placementId,
    };
  }
  return listing;
}

export function AdminPluginsPage() {
  const [rows, setRows] = useState<AdminPlugin[]>([]);
  const [handlers, setHandlers] = useState<HandlerMeta[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<{ mode: 'add' } | { mode: 'edit'; id: string } | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [installations, setInstallations] = useState<
    Array<{ businessId: string; businessName: string; status: string }>
  >([]);

  const editing = sheet?.mode === 'edit' ? rows.find((r) => r.id === sheet.id) : null;

  const statusLabel = useMemo(
    () =>
      ({
        draft: 'Draft',
        published: 'Published',
        unpublished: 'Unpublished',
        archived: 'Archived',
      }) as Record<string, string>,
    [],
  );

  async function load() {
    const [list, handlerRows, cat] = await Promise.all([
      api<AdminPlugin[]>('/api/admin/plugins'),
      api<HandlerMeta[]>('/api/admin/plugins/handlers'),
      api<Catalog>('/api/admin/plugins/function-catalog'),
    ]);
    setRows(list);
    setHandlers(handlerRows);
    setCatalog(cat);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load plugins'));
  }, []);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  function openAdd() {
    const first = handlers[0]?.id ?? '';
    setDraft(emptyDraft(first));
    setSheet({ mode: 'add' });
  }

  function openEdit(row: AdminPlugin) {
    setDraft(draftFromRow(row));
    setSheet({ mode: 'edit', id: row.id });
  }

  async function saveDraft() {
    const listing = buildListing(draft, catalog);
    const body = {
      slug: draft.slug.trim(),
      handlerId: draft.handlerId,
      name: draft.name.trim(),
      shortDescription: draft.shortDescription.trim(),
      longDescription: draft.longDescription.trim() || null,
      listing,
      sortOrder: Number(draft.sortOrder) || 0,
      functionDefinition: listing.functionDefinition,
    };
    if (sheet?.mode === 'add') {
      await run(() => api('/api/admin/plugins', { method: 'POST', body }));
    } else if (sheet?.mode === 'edit') {
      await run(() =>
        api(`/api/admin/plugins/${sheet.id}`, {
          method: 'PATCH',
          body: {
            ...body,
            slug: body.slug,
          },
        }),
      );
    }
    setSheet(null);
  }

  async function loadInstallations(id: string) {
    const list = await api<
      Array<{ businessId: string; businessName: string; status: string }>
    >(`/api/admin/plugins/${id}/installations`);
    setInstallations(list);
  }

  return (
    <div>
      <PageHeader
        title="Functions & Plugins"
        subtitle="Publish registered handlers to the merchant Plugin Store."
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={openAdd}>
            New plugin
          </button>
        }
      />

      {error ? <p className="admin-banner admin-banner-error">{error}</p> : null}

      <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--admin-border)]">
        <table className="admin-table w-full min-w-[640px]">
          <thead>
            <tr>
              <th>Name</th>
              <th>Handler</th>
              <th>Status</th>
              <th>Installs</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <div className="font-semibold">{row.name}</div>
                  <div className="text-xs text-[var(--admin-muted)]">{row.slug}</div>
                </td>
                <td className="text-sm">{row.handlerId}</td>
                <td>
                  {statusLabel[row.publicationStatus] ?? row.publicationStatus}
                  {row.globallyDisabled ? ' · Off' : ''}
                </td>
                <td>{row.installationCount}</td>
                <td className="text-right">
                  <button type="button" className="admin-btn admin-btn-ghost text-sm" onClick={() => openEdit(row)}>
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Sheet
        open={sheet != null}
        title={sheet?.mode === 'add' ? 'New plugin' : 'Edit plugin'}
        onClose={() => setSheet(null)}
      >
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <label className="block text-sm">
            Handler
            <select
              className="admin-input mt-1 w-full"
              value={draft.handlerId}
              onChange={(e) => setDraft((d) => ({ ...d, handlerId: e.target.value }))}
            >
              {handlers.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Slug
            <input
              className="admin-input mt-1 w-full"
              value={draft.slug}
              onChange={(e) => setDraft((d) => ({ ...d, slug: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            Name
            <input
              className="admin-input mt-1 w-full"
              value={draft.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            Short description
            <input
              className="admin-input mt-1 w-full"
              value={draft.shortDescription}
              onChange={(e) => setDraft((d) => ({ ...d, shortDescription: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            Long description
            <textarea
              className="admin-input mt-1 w-full"
              rows={3}
              value={draft.longDescription}
              onChange={(e) => setDraft((d) => ({ ...d, longDescription: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            Category
            <input
              className="admin-input mt-1 w-full"
              value={draft.category}
              onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
            />
          </label>
          {catalog ? (
            <fieldset className="rounded-lg border border-[var(--admin-border)] p-3">
              <legend className="px-1 text-xs font-semibold uppercase tracking-wide">Function builder</legend>
              <label className="mt-2 block text-sm">
                Trigger
                <select
                  className="admin-input mt-1 w-full"
                  value={draft.triggerId}
                  onChange={(e) => setDraft((d) => ({ ...d, triggerId: e.target.value }))}
                >
                  <option value="">—</option>
                  {catalog.triggers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-2 block text-sm">
                Action
                <select
                  className="admin-input mt-1 w-full"
                  value={draft.actionId}
                  onChange={(e) => setDraft((d) => ({ ...d, actionId: e.target.value }))}
                >
                  <option value="">—</option>
                  {catalog.actions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-2 block text-sm">
                Placement
                <select
                  className="admin-input mt-1 w-full"
                  value={draft.placementId}
                  onChange={(e) => setDraft((d) => ({ ...d, placementId: e.target.value }))}
                >
                  <option value="">—</option>
                  {catalog.placements.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
          ) : null}

          {sheet?.mode === 'edit' && editing ? (
            <div className="flex flex-wrap gap-2 border-t border-[var(--admin-border)] pt-3">
              <button
                type="button"
                className="admin-btn admin-btn-secondary text-sm"
                disabled={busy}
                onClick={() => void run(() => api(`/api/admin/plugins/${editing.id}/publish`, { method: 'POST' }))}
              >
                Publish
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-secondary text-sm"
                disabled={busy}
                onClick={() => void run(() => api(`/api/admin/plugins/${editing.id}/unpublish`, { method: 'POST' }))}
              >
                Unpublish
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-secondary text-sm"
                disabled={busy}
                onClick={() =>
                  void run(() =>
                    api(`/api/admin/plugins/${editing.id}/global-disable`, {
                      method: 'PATCH',
                      body: { disabled: !editing.globallyDisabled },
                    }),
                  )
                }
              >
                {editing.globallyDisabled ? 'Enable globally' : 'Disable globally'}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-ghost text-sm"
                onClick={() => void loadInstallations(editing.id)}
              >
                View installs
              </button>
            </div>
          ) : null}

          {installations.length > 0 ? (
            <ul className="max-h-40 overflow-y-auto text-sm">
              {installations.map((i) => (
                <li key={i.businessId}>
                  {i.businessName} — {i.status}
                </li>
              ))}
            </ul>
          ) : null}

          <button type="button" className="admin-btn admin-btn-primary mt-2" disabled={busy} onClick={() => void saveDraft()}>
            Save
          </button>
        </div>
      </Sheet>
    </div>
  );
}