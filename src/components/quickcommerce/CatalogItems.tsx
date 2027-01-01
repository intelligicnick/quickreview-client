import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { FolderPlus, Plus, SlidersHorizontal, Trash2, Upload } from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { countLabel } from '../../lib/catalog-copy';
import type { Hub, MenuCategory, MenuItem } from '../../pages/QuickMenuPage';
import { Alert, Button, ConfirmDialog, ErrorState, Field, IconButton, LoadingState, MobileActionBar, Segmented, useIsMobile } from '../ui';
import { CatalogItemCard } from './CatalogItemCard';
import { CatalogDialog } from './CatalogDialog';
import { CatalogAddItemForm } from './CatalogAddItemForm';
import { CategoryChips, CategoryFilterButton, useCategoryFilter } from './CategoryPicker';
import { card, FilterSelect, labelText, menuBase, Pager, SearchInput, table, headCells, bodyCells, useCatalogItems, useDebounced, useMutation } from './catalog-ui';

type Props = {
  hub: Hub;
  categoryId: string;
  initialQuery: string;
  /** Changes on each navigation, so repeating the same `?q=` link reapplies it. */
  visit: string;
  onCategory: (id: string) => void;
  onImport: () => void;
  onCreateCategory: () => void;
  onManageCategories: () => void;
  onDeleteCategory: (category: MenuCategory) => void;
  onWarning: (message: string) => void;
  refresh: (message?: string) => Promise<void>;
};

const statuses = [{ id: '', label: 'Any status' }, { id: 'available', label: 'Active' }, { id: 'unavailable', label: 'Unavailable' }];
const types = [{ id: '', label: 'Any type' }, { id: 'veg', label: 'Veg' }, { id: 'nonveg', label: 'Non-veg' }];

export function CatalogItems({ hub, categoryId, initialQuery, visit, onCategory, onImport, onCreateCategory, onManageCategories, onDeleteCategory, onWarning, refresh }: Props) {
  const mobile = useIsMobile();
  const { copy, categories, canManage } = hub;
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const order = useMemo(() => new Map(categories.map((c, i) => [c.id, i])), [categories]);
  const category = byId.get(categoryId);
  const [search, setSearch] = useState(initialQuery);
  const query = useDebounced(search.trim().slice(0, 120));
  const [availability, setAvailability] = useState('');
  const [type, setType] = useState('');
  const [limit, setLimit] = useState(hub.complete ? 8 : 20);
  const [paging, setPaging] = useState({ key: '', page: 1 });
  const [filters, setFilters] = useState(false);
  const [editor, setEditor] = useState<MenuItem | 'create'>();
  const [moving, setMoving] = useState<MenuItem>();
  const [deleting, setDeleting] = useState<MenuItem>();
  const [bulk, setBulk] = useState<boolean | null>(null);
  const [position, setPosition] = useState('');
  const [selection, setSelection] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const { busy, error, setError, run } = useMutation();
  const top = useRef<HTMLElement>(null);
  const moveForm = useId();

  // Any change of filter returns to the first page.
  const key = JSON.stringify([query, categoryId, availability, type, limit]);
  const page = paging.key === key ? paging.page : 1;
  const setPage = (next: number) => setPaging({ key, page: next });
  const list = useCatalogItems(hub, { q: query, categoryId, availability, type, page, limit });
  const { items: rows, total } = list;
  const filter = useCategoryFilter(hub, categoryId, onCategory);

  useEffect(() => { setSearch(initialQuery); }, [initialQuery, visit]);
  useEffect(() => { setSelection([]); }, [key, page, hub]);
  useEffect(() => {
    const last = Math.max(1, Math.ceil(total / limit));
    if (list.loaded && !list.pending && page > last) setPaging({ key, page: last });
  }, [list.loaded, list.pending, total, limit, page, key]);

  const noun = copy.itemLabel.toLowerCase();
  const nouns = copy.itemLabelPlural.toLowerCase();
  const featureLabel = copy.tabs.find((t) => t.id === 'featured')?.label;
  const heading = copy.productName === 'Menu' ? 'Menu items' : copy.itemLabelPlural;
  const first = (page - 1) * limit;
  const hasFilters = Boolean(type || availability);
  const filtered = Boolean(query) || hasFilters;
  const allSelected = selection.length > 0 && selection.length === rows.length;
  const canImport = canManage && copy.tabs.some((t) => t.id === 'import' && t.enabled);
  const clearFilters = () => { setSearch(''); setType(''); setAvailability(''); };

  async function mutate(path: string, method: 'PATCH' | 'DELETE' | 'POST', body: unknown, success: string) {
    if (!canManage) return;
    await run(async () => {
      await api(`${menuBase(hub)}/${path}`, { method, body });
      setMoving(undefined);
      setDeleting(undefined);
      setBulk(null);
      setSelecting(false);
      await refresh(success);
    });
  }
  const dismiss = () => { setMoving(undefined); setDeleting(undefined); setBulk(null); setError(''); };
  const changePage = (next: number) => {
    setPage(next);
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: 'start' });
  };

  const filterProps = { hub, selected: categoryId, onSelect: onCategory, onCreate: onCreateCategory, onManage: onManageCategories, state: filter };
  const searchBox = <SearchInput compact className="flex-1 md:basis-[200px]" label={`Search ${nouns}`} value={search} onChange={(e) => setSearch(e.target.value)} />;
  const addButtons = canManage && <>
    <Button variant={categories.length ? 'secondary' : 'primary'} onClick={onCreateCategory}><FolderPlus aria-hidden />{copy.addCategory}</Button>
    {categories.length > 0 && <Button onClick={() => setEditor('create')}><Plus aria-hidden />{copy.addItem}</Button>}
  </>;

  const bulkBar = (selection.length > 0 || selecting) && (
    <div className="flex flex-wrap items-center gap-2 bg-blue-50 px-3 py-2 text-sm max-md:rounded-xl md:px-4">
      <span className="mr-auto font-semibold text-ink" aria-live="polite">{selection.length} selected</span>
      {mobile && rows.length > 0 && <Button variant="link" onClick={() => setSelection(allSelected ? [] : rows.map((r) => r.id))}>{allSelected ? 'Clear' : 'Select all'}</Button>}
      <Button size="sm" variant="secondary" disabled={busy || !selection.length} onClick={() => { setError(''); setBulk(true); }}>Make available</Button>
      <Button size="sm" variant="secondary" disabled={busy || !selection.length} onClick={() => { setError(''); setBulk(false); }}>Mark unavailable</Button>
      <Button size="sm" variant="ghost" onClick={() => { setSelection([]); setSelecting(false); }}>{mobile ? 'Done' : 'Clear'}</Button>
    </div>
  );

  const rendered = rows.map((item, index) => {
    const parent = byId.get(item.categoryId);
    if (!parent) return null;
    const checked = selection.includes(item.id);
    return (
      <CatalogItemCard key={item.id} hub={hub} category={parent} item={item} mobile={mobile} selected={checked} selecting={selecting} tint={order.get(parent.id) ?? 0}
        position={category && !filtered ? first + index + 1 : undefined}
        onSelect={() => setSelection(checked ? selection.filter((id) => id !== item.id) : [...selection, item.id])}
        onEdit={() => setEditor(item)}
        onMove={(id, target) => {
          const row = rows.find((r) => r.id === id && r.categoryId === item.categoryId);
          if (row) { setError(''); setPosition(target ? String(target) : ''); setMoving(row); }
        }}
        onDelete={() => { setError(''); setDeleting(item); }}
        onAvailable={() => void mutate(`items/${item.id}`, 'PATCH', { isAvailable: !item.isAvailable }, 'Availability updated')}
        onFeature={() => void mutate(`items/${item.id}`, 'PATCH', { isFeatured: !item.isFeatured }, `${featureLabel} updated`)} />
    );
  });

  const frame = mobile ? card : '';
  const body = list.error ? <div className={frame}><ErrorState title={`${copy.itemLabelPlural} didn’t load`} description={list.error} onRetry={list.retry} /></div>
    : list.loading ? <div className={frame}><LoadingState label={`Loading ${nouns}`} rows={5} /></div>
    : !rows.length ? (
      <div className={cn(frame, 'flex flex-col items-center gap-2 px-4 py-10 text-center')}>
        <p className="text-base/[23px] font-semibold">{filtered ? `No matching ${nouns}` : category ? `No ${nouns} in ${category.name}` : `No ${nouns} yet`}</p>
        <p className="max-w-sm text-muted">{filtered ? 'Try a different search or clear your filters.' : canManage ? copy.emptyHint : `A manager can add ${nouns}.`}</p>
        {filtered && <Button variant="secondary" className="mt-2" onClick={clearFilters}>Clear filters</Button>}
        {canManage && category && !category.itemCount && !filtered && (
          <Button variant="secondary" className="mt-2" onClick={() => onDeleteCategory(category)}>
            <Trash2 aria-hidden />Delete {copy.categoryLabel.toLowerCase()}
          </Button>
        )}
      </div>
    ) : (
      <fieldset disabled={busy || list.pending} aria-busy={busy || list.pending} className={cn('min-w-0', list.pending && 'opacity-60')}>
        <legend className="sr-only">{heading}</legend>
        {mobile ? <ul aria-label={heading} className={cn(card, 'divide-y divide-line overflow-hidden')}>{rendered}</ul> : (
          <div className="overflow-x-auto">
            <table aria-label={heading} className={table}>
              <thead className={headCells}>
                <tr>
                  {canManage && <th scope="col"><input type="checkbox" className="block size-4 accent-brand" aria-label={`Select all ${nouns} on this page`} checked={allSelected} onChange={() => setSelection(allSelected ? [] : rows.map((r) => r.id))} /></th>}
                  <th scope="col">{copy.itemLabel}</th>
                  <th scope="col">{copy.categoryLabel}</th>
                  <th scope="col" className="text-right">Price</th>
                  <th scope="col">Status</th>
                  {canManage && <th scope="col" className="text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className={bodyCells}>{rendered}</tbody>
            </table>
          </div>
        )}
        <Pager page={page} size={limit} total={total} noun={total === 1 ? noun : nouns} onPage={changePage}
          sizes={[8, 20, 50, 100]} onSize={setLimit} className={mobile ? 'mt-2' : undefined} />
      </fieldset>
    );

  const notice = error && !moving && !deleting && bulk === null && <Alert variant="error" className="md:mx-4 md:mb-3">{error}</Alert>;
  const movingIn = moving && byId.get(moving.categoryId);

  return (
    <section ref={top} aria-label={heading} className={cn('min-w-0 scroll-mt-20', mobile ? 'flex flex-col gap-3' : card)}>
      {mobile ? <>
        <div className="flex gap-2">
          {searchBox}
          <IconButton aria-label={hasFilters ? 'Filters (on)' : 'Filters'} className={cn('relative', hasFilters && 'border-brand! text-brand!')} onClick={() => setFilters(true)}>
            <SlidersHorizontal aria-hidden />
            {hasFilters && <span aria-hidden className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand" />}
          </IconButton>
        </div>
        {categories.length > 0 && <CategoryFilterButton {...filterProps} />}
      </> : <>
        <div className="flex flex-wrap items-center gap-2 px-4 pt-3.5">
          <h2 className="flex-1 text-base/[23px] font-semibold">{heading}</h2>
          {canImport && <Button variant="ghost" onClick={onImport}><Upload aria-hidden />Import</Button>}
          {addButtons}
        </div>
        <div className={cn('flex flex-wrap items-center gap-2 px-4 py-3', !categories.length && 'border-b border-line')}>
          {searchBox}
          {categories.length > 0 && <CategoryFilterButton {...filterProps} />}
          <FilterSelect aria-label="Status" value={availability} onChange={(e) => setAvailability(e.target.value)}>
            {statuses.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </FilterSelect>
          {copy.showVegBadge && (
            <FilterSelect aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
              {types.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </FilterSelect>
          )}
        </div>
        {categories.length > 0 && <CategoryChips {...filterProps} />}
      </>}
      {bulkBar}
      {notice}
      {body}
      {mobile && addButtons && <MobileActionBar>{addButtons}</MobileActionBar>}

      {filters && mobile && (
        <CatalogDialog sheet title="Filters" onClose={() => setFilters(false)} footer={<>
          <Button variant="secondary" onClick={() => { setType(''); setAvailability(''); }}>Clear</Button>
          <Button onClick={() => setFilters(false)}>Show {nouns}</Button>
        </>}>
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-2"><span className={labelText}>Status</span>
              <Segmented variant="chips" className="flex-wrap" aria-label="Status" value={availability} onChange={setAvailability} options={statuses} /></div>
            {copy.showVegBadge && <div className="flex flex-col gap-2"><span className={labelText}>Type</span>
              <Segmented variant="chips" className="flex-wrap" aria-label="Type" value={type} onChange={setType} options={types} /></div>}
            {canManage && rows.length > 0 && (
              <Button variant="secondary" onClick={() => { setSelecting(true); setFilters(false); }}>Select several {nouns}</Button>
            )}
          </div>
        </CatalogDialog>
      )}
      {editor && (
        <CatalogAddItemForm hub={hub} category={editor === 'create' ? category : byId.get(editor.categoryId)}
          item={editor === 'create' ? undefined : editor} onClose={() => setEditor(undefined)} refresh={refresh}
          onDelete={editor === 'create' ? undefined : () => { setError(''); setEditor(undefined); setDeleting(editor); }}
          onSaved={async (id, again, warning) => {
            if (!again) setEditor(undefined);
            if (editor === 'create') { onCategory(id); clearFilters(); }
            if (warning && !again) onWarning(warning);
            else await refresh(warning ? undefined : editor === 'create' ? `${copy.itemLabel} added` : 'Changes saved');
          }} />
      )}
      {moving && (
        <CatalogDialog sheet title={`Move ${moving.name}`} busy={busy} error={error} onClose={dismiss}
          submit={{ form: moveForm, label: `Move ${noun}`, busyLabel: 'Moving…' }}>
          <form id={moveForm} onSubmit={(e) => { e.preventDefault(); void mutate('reorder', 'POST', { kind: 'item', id: moving.id, position: Number(position) }, `${copy.itemLabel} moved`); }}>
            <Field label={`Position in ${movingIn?.name} (1–${movingIn?.itemCount})`} type="number" inputMode="numeric" min="1"
              max={movingIn?.itemCount} required data-autofocus value={position} onChange={(e) => setPosition(e.target.value)} />
          </form>
        </CatalogDialog>
      )}
      <ConfirmDialog open={Boolean(deleting)} title={`Delete ${noun}?`} confirmLabel={`Delete ${noun}`} busy={busy} onClose={dismiss}
        onConfirm={() => deleting && void mutate(`items/${deleting.id}`, 'DELETE', undefined, `${copy.itemLabel} deleted`)}>
        “{deleting?.name}” and its prices will be permanently deleted.
        {error && <Alert variant="error" className="mt-3">{error}</Alert>}
      </ConfirmDialog>
      <ConfirmDialog open={bulk !== null} danger={false} busy={busy} onClose={dismiss}
        title={bulk ? `Make ${nouns} available?` : `Mark ${nouns} unavailable?`} confirmLabel={bulk ? 'Make available' : 'Mark unavailable'}
        onConfirm={() => void mutate('bulk-availability', 'PATCH', { ids: selection, isAvailable: bulk }, 'Availability updated')}>
        {countLabel(selection.length, noun, nouns)} will be {bulk ? 'available' : 'shown as unavailable'} to guests.
        {error && <Alert variant="error" className="mt-3">{error}</Alert>}
      </ConfirmDialog>
    </section>
  );
}
