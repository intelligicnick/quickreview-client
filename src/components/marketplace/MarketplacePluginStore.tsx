import { Check, Puzzle, Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { useLocationContext } from '../../lib/location-context';
import type { StorePlugin } from '../../lib/plugins/types';
import { PluginIcon } from '../plugins/PluginIcon';
import { Alert, Button, Dialog, EmptyState, ErrorState, Field, LoadingState, StatusPill, useIsMobile } from '../ui';
import { errorText, StateFrame } from './shared';

const meta = (plugin: StorePlugin) => [plugin.listing.category, plugin.version && `v${plugin.version}`].filter(Boolean).join(' · ');

function DetailList({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <section>
      <h3 className="mb-1.5 font-semibold text-ink">{title}</h3>
      <ul className="list-disc space-y-0.5 pl-5 text-body">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </section>
  );
}

export function MarketplacePluginStore({ onManage }: { onManage?: () => void }) {
  const { selected } = useLocationContext();
  const businessId = selected?.businessId ?? null;
  const mobile = useIsMobile();
  const [rows, setRows] = useState<StorePlugin[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [installing, setInstalling] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [picking, setPicking] = useState(false);
  const [detail, setDetail] = useState<StorePlugin | null>(null);
  const base = `/api/businesses/${businessId}/plugins`;

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    setLoadError(null);
    api<StorePlugin[]>(`${base}/store`)
      .then((data) => !cancelled && setRows(data))
      .catch((err) => !cancelled && setLoadError(errorText(err, 'Could not load plugin store')));
    return () => {
      cancelled = true;
    };
  }, [base, businessId, attempt]);

  const categories = useMemo(() => [...new Set((rows ?? []).map((r) => r.listing.category).filter(Boolean))].sort(), [rows]);

  async function openDetail(slug: string) {
    setOpening(slug);
    setError(null);
    try {
      setDetail(await api<StorePlugin>(`${base}/store/${slug}`));
    } catch (err) {
      setError(errorText(err, 'Could not open plugin'));
    } finally {
      setOpening(null);
    }
  }

  async function install(plugin: StorePlugin) {
    setInstalling(plugin.slug);
    setError(null);
    setMessage(null);
    try {
      await api(`${base}/${plugin.slug}/install`, { method: 'POST' });
      setRows((list) => list && list.map((r) => (r.slug === plugin.slug ? { ...r, installed: true } : r)));
      setDetail(null);
      setMessage(`${plugin.name} is installed. Find it under My plugins.`);
    } catch (err) {
      setError(errorText(err, 'Could not install this plugin. Try again.'));
    } finally {
      setInstalling(null);
    }
  }

  if (!businessId) {
    return <EmptyState icon={<Puzzle />} title="Select a location" description="Choose a location to browse plugins for that business." />;
  }
  if (!rows) {
    return (
      <StateFrame>
        {loadError
          ? <ErrorState title="Plugin store didn’t load" description={loadError} onRetry={() => setAttempt((n) => n + 1)} />
          : <LoadingState label="Loading plugins" />}
      </StateFrame>
    );
  }
  if (rows.length === 0) {
    return <EmptyState icon={<Puzzle />} title="No plugins yet" description="New plugins for your business will show up here. Check back soon." />;
  }

  const needle = q.trim().toLowerCase();
  const visible = rows.filter((r) =>
    (!category || r.listing.category === category) &&
    (!needle || `${r.name} ${r.shortDescription} ${r.slug}`.toLowerCase().includes(needle)));
  const options = ['', ...categories];

  const getButton = (plugin: StorePlugin) => (
    <Button
      aria-label={installing === plugin.slug ? undefined : `Get plugin: ${plugin.name}`}
      disabled={installing !== null}
      loading={installing === plugin.slug}
      onClick={() => void install(plugin)}
    >
      {installing === plugin.slug ? 'Installing…' : 'Get plugin'}
    </Button>
  );

  return (
    <div className="flex flex-col gap-3 md:gap-6">
      <div className="flex items-center gap-2">
        <Field label="Search plugins" hideLabel type="search" prefix={<Search />} placeholder="Search plugins"
          className="flex-1" inputClassName="md:min-h-9!" value={q} onChange={(e) => setQ(e.target.value)} />
        {mobile ? (
          <Button variant="secondary" className="max-w-[45%]" aria-label={`Category: ${category || 'All categories'}`} onClick={() => setPicking(true)}>
            <SlidersHorizontal aria-hidden />
            <span className="truncate">{category || 'Category'}</span>
          </Button>
        ) : (
          <select aria-label="Category" className="field h-9 min-h-9! w-auto! px-2! py-0!" value={category} onChange={(e) => setCategory(e.target.value)}>
            {options.map((c) => <option key={c} value={c}>{c || 'All categories'}</option>)}
          </select>
        )}
      </div>

      {message && <Alert variant="success">{message}</Alert>}
      {error && !detail && <Alert variant="error">{error}</Alert>}

      {visible.length === 0 ? (
        <EmptyState icon={<Search />} title="No plugins match" description="Try another search or category."
          action={<Button variant="secondary" onClick={() => { setQ(''); setCategory(''); }}>Clear filters</Button>} />
      ) : (
        <ul role="list" className="grid gap-3 md:grid-cols-[repeat(auto-fill,minmax(max(340px,calc(50%-8px)),1fr))] md:gap-4">
          {visible.map((plugin) => (
            <li key={plugin.id} className="flex min-w-0 flex-col gap-3.5 rounded-xl border border-line bg-white p-4 md:p-5">
              <div className="flex items-center gap-3">
                <PluginIcon slug={plugin.slug} iconUrl={plugin.listing.iconUrl} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px]/[22px] font-semibold">{plugin.name}</h2>
                  <p className="text-[13px]/[19px] text-muted">{meta(plugin)}</p>
                </div>
              </div>
              <p className="flex-1 text-body">{plugin.shortDescription}</p>
              <div className="flex flex-wrap items-center gap-2">
                {plugin.installed ? (
                  <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-paper px-3.5 font-semibold text-body md:min-h-9">
                    <Check aria-hidden size={16} />Installed
                  </span>
                ) : getButton(plugin)}
                {plugin.installed && onManage && (
                  <Button variant="ghost" aria-label={`Manage ${plugin.name}`} onClick={onManage}>Manage</Button>
                )}
                <Button variant="ghost" aria-label={`Details for ${plugin.name}`} loading={opening === plugin.slug}
                  disabled={opening !== null} onClick={() => void openDetail(plugin.slug)}>Details</Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={picking} onClose={() => setPicking(false)} title="Category">
        <ul role="list" className="-mx-2 flex flex-col">
          {options.map((c) => (
            <li key={c}>
              <button type="button" aria-pressed={c === category} onClick={() => { setCategory(c); setPicking(false); }}
                className={cn('flex min-h-12 w-full items-center justify-between rounded-lg px-2 text-left', c === category ? 'font-semibold text-brand-dark' : 'text-ink')}>
                {c || 'All categories'}
                {c === category && <Check size={18} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </Dialog>

      {detail && (
        <Dialog
          open
          variant="side"
          title={detail.name}
          description={meta(detail)}
          busy={installing !== null}
          onClose={() => { setDetail(null); setError(null); }}
          footer={!detail.installed ? getButton(detail) : onManage && <Button onClick={onManage}>Manage plugin</Button>}
        >
          {/* Focusable so keyboard users can scroll long descriptions. */}
          <div tabIndex={0} role="group" aria-label={`About ${detail.name}`} className="flex flex-col gap-5 rounded-lg">
            {error && <Alert variant="error">{error}</Alert>}
            <div className="flex items-start gap-3">
              <PluginIcon slug={detail.slug} iconUrl={detail.listing.iconUrl} />
              <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                <p className="text-ink">{detail.shortDescription}</p>
                {detail.installed && <StatusPill variant="active" label="Installed" />}
              </div>
            </div>
            {detail.longDescription && <p className="whitespace-pre-wrap text-body">{detail.longDescription}</p>}
            <DetailList title="Modules" items={detail.listing.moduleCatalog?.map((m) => m.name)} />
            <DetailList title="Permissions" items={detail.listing.requiredPermissions} />
          </div>
        </Dialog>
      )}
    </div>
  );
}
