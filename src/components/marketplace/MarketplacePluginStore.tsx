import { useEffect, useMemo, useState } from 'react';
import { Puzzle, Search } from 'lucide-react';
import { Sheet } from '../admin/ui/Sheet';
import { api, ApiError } from '../../lib/api';
import { useLocationContext } from '../../lib/location-context';
import type { StorePlugin } from '../../lib/plugins/types';

const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark';
const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold hover:bg-paper';

export function MarketplacePluginStore() {
  const { selected } = useLocationContext();
  const businessId = selected?.businessId ?? null;
  const [rows, setRows] = useState<StorePlugin[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [detail, setDetail] = useState<StorePlugin | null>(null);

  const categories = useMemo(() => {
    const set = new Set(rows.map((r) => r.listing.category).filter(Boolean));
    return [...set].sort();
  }, [rows]);

  async function load() {
    if (!businessId) return;
    const qs = new URLSearchParams();
    if (q.trim()) qs.set('q', q.trim());
    if (category) qs.set('category', category);
    const suffix = qs.toString() ? `?${qs}` : '';
    setRows(await api<StorePlugin[]>(`/api/businesses/${businessId}/plugins/store${suffix}`));
  }

  useEffect(() => {
    if (!businessId) return;
    void load().catch((err) =>
      setError(err instanceof ApiError ? err.message : 'Could not load plugin store'),
    );
  }, [businessId, q, category]);

  async function openDetail(slug: string) {
    if (!businessId) return;
    try {
      const row = await api<StorePlugin>(`/api/businesses/${businessId}/plugins/store/${slug}`);
      setDetail(row);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not open plugin');
    }
  }

  async function install(slug: string) {
    if (!businessId) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/businesses/${businessId}/plugins/${slug}/install`, { method: 'POST' });
      await load();
      if (detail?.slug === slug) await openDetail(slug);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Install failed');
    } finally {
      setBusy(false);
    }
  }

  if (!businessId) {
    return (
      <p className="mt-4 rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-muted">
        Select a location to browse plugins for that business.
      </p>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm text-muted">
        Free and premium add-ons for your business. Install from here, then manage them under My plugins.
      </p>
      {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search plugins"
            className="w-full rounded-xl border border-line bg-white py-2.5 pl-10 pr-3 text-sm"
          />
        </label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-line bg-white px-3 py-2.5 text-sm"
          aria-label="Category"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white p-8 text-center text-sm text-muted">
          No plugins published yet. Check back soon.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((plugin) => (
            <li key={plugin.id}>
              <article className="flex h-full flex-col rounded-2xl border border-line bg-white p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                    {plugin.listing.iconUrl ? (
                      <img src={plugin.listing.iconUrl} alt="" className="h-8 w-8 object-contain" />
                    ) : (
                      <Puzzle className="h-5 w-5" aria-hidden />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold leading-snug">{plugin.name}</h2>
                    <p className="text-xs text-muted">
                      {plugin.listing.category}
                      {plugin.version ? ` · v${plugin.version}` : ''}
                    </p>
                  </div>
                </div>
                <p className="mt-3 flex-1 text-sm text-muted">{plugin.shortDescription}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className={BTN_SECONDARY} onClick={() => void openDetail(plugin.slug)}>
                    Details
                  </button>
                  {plugin.installed ? (
                    <span className="inline-flex items-center rounded-xl bg-green-50 px-3 py-2 text-xs font-semibold text-green-800">
                      Installed
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={BTN_PRIMARY}
                      disabled={busy}
                      onClick={() => void install(plugin.slug)}
                    >
                      Get plugin
                    </button>
                  )}
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={detail != null} title={detail?.name ?? 'Plugin'} onClose={() => setDetail(null)}>
        {detail ? (
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
            <p className="text-sm text-muted">{detail.shortDescription}</p>
            {detail.longDescription ? <p className="text-sm">{detail.longDescription}</p> : null}
            {detail.listing.requiredPermissions?.length ? (
              <div className="text-sm">
                <p className="font-semibold">Permissions</p>
                <ul className="mt-1 list-inside list-disc text-muted">
                  {detail.listing.requiredPermissions.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-4">
              {detail.installed ? (
                <span className="text-sm font-semibold text-green-700">Already installed</span>
              ) : (
                <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => void install(detail.slug)}>
                  Get plugin
                </button>
              )}
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}