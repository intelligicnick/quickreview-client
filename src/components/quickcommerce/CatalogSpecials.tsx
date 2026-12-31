import { useEffect, useMemo, useState } from 'react';
import { Plus, Star, X } from 'lucide-react';
import { api } from '../../lib/api';
import { countLabel } from '../../lib/catalog-copy';
import { formatMenuItemPrice } from '../../lib/menu-pricing';
import type { Hub, MenuItem } from '../../pages/QuickMenuPage';
import { Alert, Button, EmptyState, ErrorState, IconButton, LoadingState, Panel, useIsMobile } from '../ui';
import { ItemPicker } from './ItemPicker';
import { card, itemPhoto, menuBase, Pager, SearchInput, TabAction, Thumb, useCatalogItems, useDebounced, useMutation } from './catalog-ui';

const SIZE = 20;

export function CatalogSpecials({ hub, label, refresh }: { hub: Hub; label: string; refresh: (message?: string) => Promise<void> }) {
  const mobile = useIsMobile();
  const { copy, counts, canManage } = hub;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [picking, setPicking] = useState(false);
  const { busy, error, run } = useMutation();
  const list = useCatalogItems(hub, { q, featured: true, page, limit: SIZE });
  const names = useMemo(() => new Map(hub.categories.map((c) => [c.id, c.name])), [hub.categories]);
  const lower = label.toLowerCase();
  const place = copy.productName.toLowerCase();
  const count = (n: number) => countLabel(n, copy.itemLabel, copy.itemLabelPlural);
  const left = counts.total - counts.featured;
  const set = (item: MenuItem, isFeatured: boolean) => api(`${menuBase(hub)}/items/${item.id}`, { method: 'PATCH', body: { isFeatured } });

  useEffect(() => {
    const last = Math.max(1, Math.ceil(list.total / SIZE));
    if (list.loaded && !list.pending && page > last) setPage(last);
  }, [list.loaded, list.pending, list.total, page]);

  async function add(items: MenuItem[]) {
    try {
      for (let i = 0; i < items.length; i += 5) await Promise.all(items.slice(i, i + 5).map((item) => set(item, true)));
    } catch (err) {
      void refresh();
      throw err;
    }
    setPicking(false);
    await refresh(`${count(items.length)} added to ${lower}`);
  }

  const rows = list.error ? <ErrorState description={list.error} onRetry={list.retry} />
    : list.loading ? <LoadingState />
    : !list.items.length ? <p className="px-4 py-8 text-center text-muted">Nothing matches “{q}”.</p>
    : <>
      <ul className="divide-y divide-line" aria-busy={busy || list.pending}>
        {list.items.map((item, i) => (
          <li key={item.id} className="flex min-h-[60px] items-center gap-3 py-2 pr-1 pl-3 md:pr-4 md:pl-5">
            {!mobile && <span className="w-5 text-center text-[13px] text-muted tabular-nums">{(page - 1) * SIZE + i + 1}</span>}
            <Thumb src={itemPhoto(item)} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{item.name}</p>
              <p className="truncate text-[13px]/[18px] text-muted">
                {mobile ? formatMenuItemPrice(item) : names.get(item.categoryId)}{!item.isAvailable && ' · Unavailable'}
              </p>
            </div>
            {!mobile && <span className="shrink-0 text-body tabular-nums">{formatMenuItemPrice(item)}</span>}
            {canManage && (
              <IconButton variant="ghost" aria-label={`Remove ${item.name} from ${lower}`} disabled={busy}
                onClick={() => void run(async () => { await set(item, false); await refresh(`Removed from ${lower}`); })}>
                <X aria-hidden />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
      {list.total > SIZE && <Pager page={page} size={SIZE} total={list.total} onPage={setPage} className="max-md:border-t max-md:border-line max-md:px-4" />}
    </>;

  return (
    <>
      {canManage && <TabAction><Button disabled={left <= 0} onClick={() => setPicking(true)}><Plus aria-hidden />Add {copy.itemLabelPlural.toLowerCase()}</Button></TabAction>}
      {error && <Alert variant="error">{error}</Alert>}
      {counts.featured > SIZE && <SearchInput label={`Search ${lower}`} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />}
      {!counts.featured ? (
        <EmptyState icon={<Star />} title={`Nothing in ${lower} yet`}
          description={counts.total ? `Add ${copy.itemLabelPlural.toLowerCase()} to pin them to the top of your ${place}.` : `Add ${copy.itemLabelPlural.toLowerCase()} to your ${place} first.`} />
      ) : mobile ? <>
        <p className="text-sm text-muted">Pinned to the top of your {place}.</p>
        <div className={`${card} overflow-hidden`}>{rows}</div>
      </> : (
        <Panel flush title={`${count(counts.featured)} pinned to the top of your ${place}`} subtitle={`Guests see them in ${place} order`}>{rows}</Panel>
      )}
      {picking && (
        <ItemPicker hub={hub} featured={false} title={mobile && /special/i.test(label) ? 'Add to special' : `Add to ${lower}`}
          description={`${count(left)} not pinned yet`} confirmLabel={(n) => (n ? `Add ${count(n)}` : `Add ${copy.itemLabelPlural.toLowerCase()}`)}
          onConfirm={add} onClose={() => setPicking(false)} />
      )}
    </>
  );
}
