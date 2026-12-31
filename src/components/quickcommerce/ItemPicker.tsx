import { useMemo, useState } from 'react';
import { formatMenuItemPrice } from '../../lib/menu-pricing';
import type { Hub, MenuItem } from '../../pages/QuickMenuPage';
import { ErrorState, LoadingState } from '../ui';
import { CatalogDialog } from './CatalogDialog';
import { errorText, Pager, SearchInput, useCatalogItems, useDebounced } from './catalog-ui';

type Props = {
  hub: Hub;
  title: string;
  description: string;
  featured?: boolean;
  availability?: string;
  max?: number;
  confirmLabel: (count: number) => string;
  onConfirm: (items: MenuItem[]) => Promise<void> | void;
  onClose: () => void;
};

const SIZE = 20;

/** Searchable multi-select of catalogue items. */
export function ItemPicker({ hub, title, description, featured, availability, max = 100, confirmLabel, onConfirm, onClose }: Props) {
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [paging, setPaging] = useState({ q: '', page: 1 });
  const page = paging.q === q ? paging.page : 1;
  const [chosen, setChosen] = useState<MenuItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useCatalogItems(hub, { q, featured, availability, page, limit: SIZE });
  const names = useMemo(() => new Map(hub.categories.map((c) => [c.id, c.name])), [hub.categories]);
  const nouns = hub.copy.itemLabelPlural.toLowerCase();

  async function confirm() {
    if (busy || !chosen.length) return;
    setBusy(true);
    setError('');
    try {
      await onConfirm(chosen);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <CatalogDialog title={title} description={description} busy={busy} dirty={chosen.length > 0} error={error} onClose={onClose}
      submit={{ form: 'item-picker', label: confirmLabel(chosen.length), disabled: !chosen.length }}>
      <form id="item-picker" className="flex flex-col gap-4 md:gap-5" onSubmit={(e) => { e.preventDefault(); void confirm(); }}>
        <SearchInput label={`Search ${nouns}`} value={search} onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} />
        <fieldset disabled={busy} className="min-w-0 overflow-hidden rounded-xl border border-line">
          <legend className="sr-only">{hub.copy.itemLabelPlural}</legend>
          {list.error ? <ErrorState description={list.error} onRetry={list.retry} />
            : list.loading ? <LoadingState rows={5} />
            : !list.items.length ? <p role="status" className="px-4 py-8 text-center text-muted">{q ? `No ${nouns} match “${q}”.` : `No ${nouns} left to choose.`}</p>
            : (
              <ul className="divide-y divide-line" aria-busy={list.pending}>
                {list.items.map((item) => {
                  const checked = chosen.some((c) => c.id === item.id);
                  return (
                    <li key={item.id}>
                      <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-paper">
                        <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={checked} disabled={!checked && chosen.length >= max}
                          onChange={() => setChosen(checked ? chosen.filter((c) => c.id !== item.id) : [...chosen, item])} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-ink">{item.name}</span>
                          <span className="block truncate text-[13px]/[18px] text-muted">{names.get(item.categoryId)}</span>
                        </span>
                        <span className="shrink-0 text-sm text-body tabular-nums">{formatMenuItemPrice(item)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          {list.total > SIZE && <Pager page={page} size={SIZE} total={list.total} onPage={(next) => setPaging({ q, page: next })} className="max-md:border-t max-md:border-line max-md:px-4" />}
        </fieldset>
      </form>
    </CatalogDialog>
  );
}
