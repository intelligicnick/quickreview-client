import { useId, useMemo, useState } from 'react';
import {
  ArrowUpDown, CakeSlice, Coffee, CookingPot, Cookie, CupSoda, Eye, Folder, FolderPlus, GripVertical, Layers, Leaf,
  Pencil, Pizza, SearchX, Soup, Trash2, Utensils,
} from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { countLabel, formatCount } from '../../lib/catalog-copy';
import { dragIdFromDataTransfer } from '../../lib/reorder';
import type { Hub, MenuCategory } from '../../pages/QuickMenuPage';
import { Alert, Button, ConfirmDialog, EmptyState, Field, IconButton, Segmented, useIsMobile } from '../ui';
import { CatalogActionMenu } from './CatalogActionMenu';
import { CatalogDialog } from './CatalogDialog';
import { CategoryPriceVariantsEditor, cleanSizes, sizesError, type SizeDraft } from './CategoryPriceVariantsEditor';
import { CatalogTable, card, FilterSelect, headCells, bodyCells, menuBase, Pager, rowIcon, SearchInput, TabAction, useMutation } from './catalog-ui';

export type CategoryChange =
  | { kind: 'create' }
  | { kind: 'edit' | 'delete' | 'move'; category: MenuCategory; position?: number };

const PAGE_SIZE = 10;
const DEFAULT_SIZES: SizeDraft[] = [{ name: 'Half' }, { name: 'Full' }];

function CategorySymbol({ name, food }: { name: string; food: boolean }) {
  const Icon = !food ? Folder
    : /starter|salad|appetizer/i.test(name) ? Leaf
    : /coffee|tea\b|chai/i.test(name) ? Coffee
    : /drink|beverage|juice|shake|mocktail/i.test(name) ? CupSoda
    : /dessert|sweet|cake/i.test(name) ? CakeSlice
    : /roti|bread|naan/i.test(name) ? Cookie
    : /soup|noodle|chinese/i.test(name) ? Soup
    : /pizza|fast food/i.test(name) ? Pizza
    : /main|curry/i.test(name) ? CookingPot : Utensils;
  return <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-md bg-paper text-body"><Icon size={16} /></span>;
}

export function categoriesSummary(hub: Hub) {
  const filled = hub.categories.filter((c) => c.itemCount > 0).length;
  return `${countLabel(hub.categories.length, hub.copy.categoryLabel, hub.copy.categoryLabelPlural)}, ${formatCount(filled)} with ${hub.copy.itemLabelPlural.toLowerCase()}`;
}

export function CatalogCategories({ hub, onSelect, onChange }: {
  hub: Hub;
  onSelect: (categoryId: string) => void;
  onChange: (change: CategoryChange) => void;
}) {
  const mobile = useIsMobile();
  const { categories, copy, canManage } = hub;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'filled' | 'empty'>('all');
  const [sort, setSort] = useState('order');
  const [page, setPage] = useState(1);
  const label = copy.categoryLabel.toLowerCase();
  const plural = copy.categoryLabelPlural.toLowerCase();
  const items = copy.itemLabelPlural.toLowerCase();
  const sized = hub.priceVariantScope === 'category';

  const filled = useMemo(() => categories.filter((c) => c.itemCount > 0).length, [categories]);
  const matches = useMemo(() => {
    const query = search.trim().toLowerCase();
    const rows = categories.map((category, i) => ({ category, order: i + 1 })).filter(({ category }) =>
      (!query || category.name.toLowerCase().includes(query))
      && (filter === 'all' || (category.itemCount > 0) === (filter === 'filled')));
    if (sort === 'name') rows.sort((a, b) => a.category.name.localeCompare(b.category.name));
    if (sort === 'most') rows.sort((a, b) => b.category.itemCount - a.category.itemCount);
    return rows;
  }, [categories, search, filter, sort]);
  const current = Math.min(page, Math.max(1, Math.ceil(matches.length / PAGE_SIZE)));
  const rows = matches.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const draggable = canManage && !mobile && !search && filter === 'all' && sort === 'order';
  const sizesOf = (c: MenuCategory) => c.priceVariants.map((v) => v.name).join(', ') || 'One price';

  const menu = (category: MenuCategory) => canManage && (
    <CatalogActionMenu className={rowIcon} ariaLabel={`More actions for ${category.name}`} title={category.name} actions={[
      ...(mobile ? [{ label: `Edit ${label}`, icon: <Pencil aria-hidden />, onClick: () => onChange({ kind: 'edit', category }) }] : []),
      { label: `View ${items}`, icon: <Eye aria-hidden />, onClick: () => onSelect(category.id) },
      { label: 'Move to position', icon: <ArrowUpDown aria-hidden />, disabled: categories.length < 2, onClick: () => onChange({ kind: 'move', category }) },
      { label: `Delete ${label}`, icon: <Trash2 aria-hidden />, danger: true, onClick: () => onChange({ kind: 'delete', category }) },
    ]} />
  );

  const add = canManage && (
    <TabAction><Button onClick={() => onChange({ kind: 'create' })}><FolderPlus aria-hidden />{copy.addCategory}</Button></TabAction>
  );
  if (!categories.length) {
    return <>{add}<EmptyState icon={<Layers />} title={`No ${plural} yet`} description={canManage ? `Add a ${label} to group your ${items}.` : `A manager can add ${plural}.`} /></>;
  }

  const empty = (
    <div className={cn(!mobile && '[&>div]:border-0')}>
      <EmptyState icon={<SearchX />} title={`No matching ${plural}`} description="Try a different name or filter."
        action={<Button variant="secondary" onClick={() => { setSearch(''); setFilter('all'); setPage(1); }}>Clear filters</Button>} />
    </div>
  );

  return (
    <div className="flex min-w-0 flex-col gap-3 md:gap-0">
      {add}
      <div className={cn('flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:gap-2 md:p-3.5', !mobile && `${card} md:rounded-b-none md:border-b-0`)}>
        <SearchInput compact className="md:flex-[1_1_240px]" label={`Search ${countLabel(categories.length, label, plural)}`}
          value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Segmented className="max-md:w-full" aria-label={`Filter ${plural}`} value={filter} onChange={(next) => { setFilter(next); setPage(1); }} options={[
            { id: 'all', label: `All ${formatCount(categories.length)}` },
            { id: 'filled', label: `With ${items} ${formatCount(filled)}` },
            { id: 'empty', label: `Empty ${formatCount(categories.length - filled)}` },
          ]} />
          <FilterSelect aria-label="Sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="order">{copy.productName === 'Menu' ? 'Menu order' : 'Display order'}</option>
            <option value="name">Name A–Z</option>
            <option value="most">Most {items}</option>
          </FilterSelect>
        </div>
      </div>
      <div className={cn(!mobile && 'overflow-hidden rounded-b-xl border border-line bg-white')}>
        <CatalogTable bare={!mobile} label={copy.categoryLabelPlural} empty={rows.length ? undefined : empty} rows={rows.map(({ category, order }) => (
          <li key={category.id} className="flex items-center gap-1 pr-1">
            <button type="button" onClick={() => onSelect(category.id)} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-3 text-left">
              <span className="w-6 shrink-0 text-center text-[13px] text-muted tabular-nums">{order}</span>
              <CategorySymbol name={category.name} food={copy.showVegBadge} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{category.name}</span>
                <span className="block truncate text-[13px]/[19px] text-muted">
                  {countLabel(category.itemCount, copy.itemLabel, copy.itemLabelPlural)}{sized && ` · ${sizesOf(category)}`}
                </span>
              </span>
            </button>
            {menu(category)}
          </li>
        ))}>
          <thead className={headCells}>
            <tr>
              <th scope="col" className="w-28">Order</th>
              <th scope="col">{copy.categoryLabel}</th>
              {sized && <th scope="col">Sizes</th>}
              <th scope="col" className="text-right">{copy.itemLabelPlural}</th>
              {canManage && <th scope="col" className="w-40 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className={bodyCells}>
            {rows.map(({ category, order }) => (
              <tr key={category.id}
                draggable={draggable}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', category.id)}
                onDragOver={(e) => { if (draggable) e.preventDefault(); }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = dragIdFromDataTransfer(e.dataTransfer);
                  const source = categories.find((c) => c.id === id);
                  if (draggable && source && source !== category) onChange({ kind: 'move', category: source, position: order });
                }}>
                <td><span className="flex items-center gap-2">{draggable && <GripVertical size={16} aria-hidden className="cursor-grab text-muted" />}{order}</span></td>
                <td className="w-1/2 max-w-0">
                  <button type="button" onClick={() => onSelect(category.id)} title={category.name}
                    className="flex max-w-full items-center gap-3 rounded-md text-left font-semibold text-ink hover:text-brand-dark">
                    <CategorySymbol name={category.name} food={copy.showVegBadge} />
                    <span className="truncate">{category.name}</span>
                  </button>
                </td>
                {sized && <td className="w-1/3 max-w-0 truncate">{sizesOf(category)}</td>}
                <td className="text-right">{formatCount(category.itemCount)}</td>
                {canManage && (
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <IconButton className={rowIcon} aria-label={`Edit ${category.name}`} onClick={() => onChange({ kind: 'edit', category })}><Pencil aria-hidden /></IconButton>
                      {menu(category)}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </CatalogTable>
        {!mobile && rows.length > 0 && <Pager page={current} size={PAGE_SIZE} total={matches.length} onPage={setPage} />}
      </div>
      {mobile && matches.length > PAGE_SIZE && <Pager page={current} size={PAGE_SIZE} total={matches.length} onPage={setPage} />}
    </div>
  );
}

export function CategoryDialog({ hub, change, onClose, onSaved }: {
  hub: Hub;
  change: CategoryChange;
  onClose: () => void;
  onSaved: (message: string, selectId?: string, warning?: boolean) => void;
}) {
  const formId = useId();
  const { kind } = change;
  const category = change.kind === 'create' ? undefined : change.category;
  const sized = hub.priceVariantScope === 'category';
  const original = category ? hub.categories.findIndex((row) => row.id === category.id) + 1 : hub.categories.length + 1;
  const [initialSizes] = useState<SizeDraft[]>(() => !sized ? [] : category ? category.priceVariants.map(({ id, name }) => ({ id, name })) : DEFAULT_SIZES);
  const [name, setName] = useState(category?.name ?? '');
  const [position, setPosition] = useState(String((change.kind === 'move' && change.position) || original));
  const [sizes, setSizes] = useState(initialSizes);
  const [confirming, setConfirming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, setError, run } = useMutation();
  const label = hub.copy.categoryLabel;
  const lower = label.toLowerCase();
  const items = hub.copy.itemLabelPlural.toLowerCase();
  const blocked = kind === 'delete' && Boolean(category?.itemCount);
  const duplicate = (kind === 'create' || kind === 'edit') && hub.categories.some((c) => c.id !== category?.id && c.name.toLowerCase() === name.trim().toLowerCase());
  const sizesChanged = JSON.stringify(cleanSizes(sizes)) !== JSON.stringify(initialSizes);
  const removed = initialSizes.filter((size) => size.id && !sizes.some((row) => row.id === size.id));
  const dirty = kind !== 'delete' && (name !== (category?.name ?? '') || Number(position) !== original || sizesChanged);
  const base = menuBase(hub);
  const move = (id: string) => api(`${base}/reorder`, { method: 'POST', body: { kind: 'category', id, position: Number(position) } });

  function submit() {
    if (busy || blocked) return;
    if (kind === 'create' || kind === 'edit') {
      if (!name.trim()) return setError('Enter a name.');
      const invalid = sizesError(sizes);
      if (invalid) return setError(invalid);
      if (removed.length && category?.itemCount) return setConfirming(true);
    }
    void save();
  }

  async function save() {
    await run(async () => {
      if (kind === 'move' && category) {
        await move(category.id);
        onSaved(`${label} moved`);
      } else if (kind === 'delete' && category) {
        await api(`${base}/categories/${category.id}`, { method: 'DELETE' });
        onSaved(`${label} deleted`);
      } else if (category) {
        const body = { ...(name.trim() !== category.name && { name: name.trim() }), ...(sizesChanged && { priceVariants: cleanSizes(sizes) }) };
        if (Object.keys(body).length) await api(`${base}/categories/${category.id}?compact=1`, { method: 'PATCH', body });
        if (Number(position) !== original) await move(category.id);
        onSaved(`${label} updated`);
      } else {
        const saved = await api<{ id: string }>(`${base}/categories`, { method: 'POST', body: { name: name.trim() } });
        try {
          if (sizesChanged) await api(`${base}/categories/${saved.id}?compact=1`, { method: 'PATCH', body: { priceVariants: cleanSizes(sizes) } });
          if (Number(position) !== original) await move(saved.id);
        } catch {
          // The category already exists. Never retry creation after a later step fails.
          onSaved(`${label} added, but its sizes or order were not saved. Edit it to try again.`, saved.id, true);
          return;
        }
        onSaved(`${label} added`, saved.id);
      }
    });
    setConfirming(false);
  }

  const title = { create: hub.copy.addCategory, edit: `Edit ${lower}`, delete: blocked ? `Can’t delete this ${lower}` : `Delete ${lower}?`, move: `Move ${name}` }[kind];

  if (blocked) {
    return (
      <CatalogDialog sheet title={title} onClose={onClose} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
        <p className="text-body [overflow-wrap:anywhere]">“{name}” has {countLabel(category!.itemCount, hub.copy.itemLabel, items)}. Only empty {hub.copy.categoryLabelPlural.toLowerCase()} can be deleted.</p>
      </CatalogDialog>
    );
  }

  return (
    <CatalogDialog title={title} description={kind === 'edit' ? category?.name : undefined} sheet={kind === 'delete' || kind === 'move'}
      onClose={onClose} busy={busy} dirty={dirty} error={error}
      onDelete={kind === 'edit' && category && !category.itemCount ? () => setConfirmDelete(true) : undefined}
      deleteLabel={`Delete ${lower}`}
      submit={{
        form: formId,
        label: kind === 'delete' ? `Delete ${lower}` : kind === 'move' ? 'Move' : `Save ${lower}`,
        busyLabel: kind === 'delete' ? 'Deleting…' : undefined,
        danger: kind === 'delete',
        disabled: (kind === 'move' || kind === 'edit') && !dirty,
      }}>
      <form id={formId} onSubmit={(event) => { event.preventDefault(); event.stopPropagation(); submit(); }}>
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-5">
          {kind === 'delete' ? (
            <p className="text-body [overflow-wrap:anywhere]">“{name}”{category?.priceVariants.length ? ' and its sizes' : ''} will be permanently deleted.</p>
          ) : kind === 'move' ? (
            <Field label={`Position (1–${hub.categories.length})`} type="number" inputMode="numeric" required min={1} max={hub.categories.length}
              data-autofocus value={position} onChange={(e) => setPosition(e.target.value)} />
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Field label={`${label} name`} required maxLength={120} data-autofocus value={name} onChange={(e) => { setName(e.target.value); setError(''); }} />
                {duplicate && <Alert variant="warning">Another {lower} already has this name.</Alert>}
              </div>
              <Field label="Display order" type="number" inputMode="numeric" required min={1} max={hub.categories.length + (category ? 0 : 1)}
                value={position} onChange={(e) => setPosition(e.target.value)} />
              {sized && (
                <div className="border-t border-line pt-5">
                  <CategoryPriceVariantsEditor rows={sizes} onChange={(rows) => { setSizes(rows); setError(''); }} />
                </div>
              )}
            </>
          )}
        </fieldset>
      </form>
      <ConfirmDialog open={confirming} title="Remove sizes?" confirmLabel="Remove and save" busy={busy} onConfirm={() => void save()} onClose={() => setConfirming(false)}>
        Removing {removed.map((size) => `“${size.name}”`).join(', ')} deletes those prices for all {items} in this {lower}.
      </ConfirmDialog>
      <ConfirmDialog open={confirmDelete} title={`Delete ${lower}?`} confirmLabel={`Delete ${lower}`} busy={busy}
        onConfirm={() => void run(async () => {
          if (!category) return;
          await api(`${base}/categories/${category.id}`, { method: 'DELETE' });
          onSaved(`${label} deleted`);
        })} onClose={() => setConfirmDelete(false)}>
        “{name}”{category?.priceVariants.length ? ' and its sizes' : ''} will be permanently deleted.
      </ConfirmDialog>
    </CatalogDialog>
  );
}
