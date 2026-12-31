import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Layers, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { capitalize } from '../../lib/catalog-copy';
import { formatInr } from '../../lib/menu-pricing';
import {
  comboPricePreview, createMenuCombo, deleteMenuCombo, updateMenuCombo, MENU_BUNDLE_MAX_LINES, MENU_BUNDLE_MIN_LINES,
  type MenuCombo, type MenuComboDiscountType,
} from '../../lib/menu-combos';
import type { Hub, MenuItem } from '../../pages/QuickMenuPage';
import { MenuComboCombinedImage } from '../menu/MenuComboCombinedImage';
import { Alert, Button, ConfirmDialog, EmptyState, ErrorState, Field, IconButton, LoadingState, Segmented, StatusPill, useIsMobile } from '../ui';
import { CatalogActionMenu } from './CatalogActionMenu';
import { CatalogDialog } from './CatalogDialog';
import { ToggleSwitch } from './ToggleSwitch';
import { control, errorText, itemPhoto, labelText, menuBase, Pager, rowIcon, SearchInput, SwitchRow, CatalogTable, headCells, bodyCells, TabAction, Thumb, useDebounced, useMutation } from './catalog-ui';

type DishOption = {
  itemId: string;
  itemName: string;
  categoryName: string;
  variantId: string | null;
  variantLabel: string | null;
  unitPriceInr: number;
  imageUrl: string | null;
  key: string;
};

function dishOptions(items: MenuItem[], categories: Map<string, Hub['categories'][number]>, categoryScoped: boolean): DishOption[] {
  const out: DishOption[] = [];
  for (const item of items) {
    const cat = categories.get(item.categoryId);
    if (!cat || !item.isAvailable) continue;
    const base = { itemId: item.id, itemName: item.name, categoryName: cat.name, imageUrl: itemPhoto(item) };
    const variants = item.variantPrices ?? [];
    if (variants.length > 1) {
      const defs = categoryScoped ? cat.priceVariants : item.priceVariants;
      for (const vp of variants) {
        out.push({ ...base, key: `${item.id}:${vp.variantId}`, variantId: vp.variantId, unitPriceInr: vp.priceInr,
          variantLabel: defs?.find((v) => v.id === vp.variantId)?.name ?? null });
      }
    } else {
      const price = item.displayPriceInr ?? item.priceInr;
      if (price != null) out.push({ ...base, key: item.id, variantId: null, variantLabel: null, unitPriceInr: price });
    }
  }
  return out;
}

type FormState = { name: string; selected: DishOption[]; discountType: MenuComboDiscountType; discountValue: string; isAvailable: boolean };

function initialForm(combo?: MenuCombo): FormState {
  return {
    name: combo?.name ?? '',
    selected: combo?.lines.map((line) => ({
      ...line, key: line.variantId ? `${line.itemId}:${line.variantId}` : line.itemId,
      itemName: line.name, categoryName: '', imageUrl: line.imageUrl ?? null,
    })) ?? [],
    discountType: combo?.discountType ?? 'percent',
    discountValue: String(combo?.discountValue ?? 10),
    isAvailable: combo?.isAvailable ?? true,
  };
}

export function bundleSingular(label: string): string {
  const lower = label.trim().toLowerCase();
  return (lower.endsWith('s') && lower.length > 3 ? lower.slice(0, -1) : lower) || 'combo';
}

const withSize = (name: string, size: string | null) => (size ? `${name} (${size})` : name);
const includes = (combo: MenuCombo) => combo.lines.map((line) => withSize(line.name, line.variantLabel)).join(', ');
const pageSize = 8;

function ComboThumb({ lines, name, className }: { lines: { name: string; imageUrl?: string | null }[]; name: string; className: string }) {
  const pictured = lines.filter((line) => line.imageUrl);
  if (!pictured.length) return <Thumb className={className} />;
  return <div aria-hidden className={cn('shrink-0 overflow-hidden rounded-md', className)}><MenuComboCombinedImage lines={pictured} comboName={name} /></div>;
}

function OptionPicker({ hub, selected, onChange, onDone }: { hub: Hub; selected: DishOption[]; onChange: (rows: DishOption[]) => void; onDone: () => void }) {
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim());
  const [paging, setPaging] = useState({ query: '', page: 1 });
  const page = paging.query === query ? paging.page : 1;
  const results = useRef<HTMLDivElement>(null);
  const byId = useMemo(() => new Map(hub.categories.map((c) => [c.id, c])), [hub.categories]);
  const categoryScoped = hub.priceVariantScope === 'category';
  const [matches, setMatches] = useState<DishOption[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [attempt, setAttempt] = useState(0);
  const label = hub.copy.itemLabelPlural.toLowerCase();
  const base = menuBase(hub);
  useEffect(() => {
    let active = true;
    setStatus('loading');
    const params = new URLSearchParams({ q: query, page: String(page), limit: String(pageSize), availability: 'available' });
    void api<{ items: MenuItem[]; total: number }>(`${base}/items?${params}`)
      .then((data) => {
        if (!active) return;
        setMatches(dishOptions(data.items, byId, categoryScoped));
        setTotal(data.total);
        setStatus('ready');
      }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [base, byId, categoryScoped, query, page, attempt]);

  return (
    <div className="flex flex-col gap-2 border-t border-line bg-paper p-3">
      <div className="flex items-center gap-2">
        <SearchInput compact className="flex-1" label={`Search ${label}`} value={search} onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || (event.key !== 'Enter' && event.key !== 'ArrowDown')) return;
            event.preventDefault();
            results.current?.querySelector<HTMLInputElement>('input:enabled')?.focus();
          }} />
        <Button variant="secondary" size="sm" onClick={onDone}>Done</Button>
      </div>
      <p className="text-xs/[17px] text-body" aria-live="polite">Choose {MENU_BUNDLE_MIN_LINES}–{MENU_BUNDLE_MAX_LINES} {label}. {selected.length} selected.</p>
      <div ref={results} className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
        {status === 'loading' && <LoadingState label={`Loading ${label}`} rows={3} />}
        {status === 'error' && <ErrorState title={`${capitalize(label)} didn’t load`} onRetry={() => setAttempt(attempt + 1)} />}
        {status === 'ready' && matches.map((row) => {
          const checked = selected.some((item) => item.key === row.key);
          const disabled = !checked && selected.length >= MENU_BUNDLE_MAX_LINES;
          return (
            <label key={row.key} className={cn('flex min-h-12 items-center gap-3 px-3 py-1.5', checked ? 'bg-blue-50' : 'hover:bg-paper', disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer')}>
              <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={checked} disabled={disabled}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  if (!event.repeat) event.currentTarget.click();
                }}
                onChange={() => onChange(checked ? selected.filter((item) => item.key !== row.key) : [...selected, row])} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{withSize(row.itemName, row.variantLabel)}</span>
                <span className="block truncate text-xs/4 text-muted">{row.categoryName}</span>
              </span>
              <span className="shrink-0 text-sm tabular-nums">{formatInr(row.unitPriceInr)}</span>
            </label>
          );
        })}
        {status === 'ready' && !matches.length && <p className="p-4 text-center text-muted" role="status">No priced {label} found.</p>}
      </div>
      {total > pageSize && <Pager page={page} size={pageSize} total={total} onPage={(next) => setPaging({ query, page: next })} className="md:border-0! md:p-0!" />}
    </div>
  );
}

function ComboDialog({ hub, combo, bundle, onClose, onDelete, onSuccess }: {
  hub: Hub; combo?: MenuCombo; bundle: string; onClose: () => void; onDelete: () => void; onSuccess: (message: string) => void;
}) {
  const mobile = useIsMobile();
  const formId = useId();
  const [initial] = useState(() => initialForm(combo));
  const [form, setForm] = useState(initial);
  const [picking, setPicking] = useState(!combo);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const { selected } = form;
  const subtotal = selected.reduce((sum, row) => sum + row.unitPriceInr, 0);
  const discountValue = Number(form.discountValue);
  const percent = form.discountType === 'percent';
  const validDiscount = !!form.discountValue.trim() && Number.isFinite(discountValue) && discountValue >= 0 && (!percent || discountValue <= 100);
  const price = comboPricePreview(subtotal, form.discountType, discountValue);
  const savings = Math.max(0, Math.round(subtotal) - price);
  const title = capitalize(bundle);
  const label = hub.copy.itemLabelPlural.toLowerCase();
  const place = hub.copy.productName.toLowerCase();

  function change(patch: Partial<FormState>) {
    setError('');
    setForm((previous) => ({ ...previous, ...patch }));
  }

  async function submit() {
    if (pending.current) return;
    if (!form.name.trim()) return setError(`Enter a ${bundle} name.`);
    if (selected.length < MENU_BUNDLE_MIN_LINES || selected.length > MENU_BUNDLE_MAX_LINES) {
      return setError(`Choose ${MENU_BUNDLE_MIN_LINES}–${MENU_BUNDLE_MAX_LINES} different ${label}.`);
    }
    if (!validDiscount) return setError(percent ? 'Enter a percentage from 0 to 100.' : 'Enter a discount of ₹0 or more.');
    pending.current = true;
    setBusy(true);
    setError('');
    const payload = {
      name: form.name.trim(), lines: selected.map(({ itemId, variantId }) => ({ itemId, variantId })),
      discountType: form.discountType, discountValue, isAvailable: form.isAvailable,
    };
    try {
      if (combo) await updateMenuCombo(hub.locationId, combo.id, payload);
      else await createMenuCombo(hub.locationId, payload);
    } catch (err) {
      setError(errorText(err, `Could not save ${bundle}. Try again.`));
      pending.current = false;
      setBusy(false);
      return;
    }
    onSuccess(`${title} ${combo ? 'updated' : 'created'}`);
  }

  return (
    <CatalogDialog title={`${combo ? 'Edit' : 'Add'} ${bundle}`} description={mobile ? undefined : combo?.name}
      dirty={dirty} busy={busy} error={error} onClose={onClose}
      onDelete={combo ? onDelete : undefined} deleteLabel={mobile ? `Delete ${bundle}` : 'Delete'}
      submit={{ form: formId, label: `Save ${bundle}` }}>
      <form id={formId} noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4 md:gap-5">
          <div className="flex items-start gap-4">
            <div className="flex flex-col gap-1.5">
              <span className={labelText}>Photo</span>
              <ComboThumb lines={selected.map((row) => ({ name: row.itemName, imageUrl: row.imageUrl }))} name={form.name || title} className="size-22 rounded-lg!" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Field label={`${title} name`} required maxLength={160} value={form.name} data-autofocus={combo ? undefined : true}
                onChange={(event) => change({ name: event.target.value })} />
              <p className="text-xs/[17px] text-muted">The photo comes from the {label} inside.</p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={labelText} id={`${formId}-lines`}>What’s included</span>
            <div role="group" aria-labelledby={`${formId}-lines`} className="overflow-hidden rounded-xl border border-line">
              <ul className="divide-y divide-line">
                {selected.map((row) => (
                  <li key={row.key} className="flex min-h-[60px] items-center gap-3 py-2 pr-2 pl-3">
                    <Thumb src={row.imageUrl} className="size-11 md:h-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{row.itemName}</span>
                      <span className="block truncate text-[13px]/[18px] text-muted tabular-nums">{row.variantLabel && `${row.variantLabel}, `}{formatInr(row.unitPriceInr)}</span>
                    </span>
                    <IconButton variant="ghost" aria-label={`Remove ${withSize(row.itemName, row.variantLabel)}`}
                      onClick={() => change({ selected: selected.filter((item) => item.key !== row.key) })}><X aria-hidden /></IconButton>
                  </li>
                ))}
              </ul>
              {picking ? <div className={cn(!selected.length && '[&>div]:border-t-0')}><OptionPicker hub={hub} selected={selected} onChange={(rows) => change({ selected: rows })} onDone={() => setPicking(false)} /></div>
                : <div className={cn('px-3 py-1', selected.length > 0 && 'border-t border-line')}>
                  <Button variant="link" onClick={() => setPicking(true)}><Plus aria-hidden />Add {hub.copy.itemLabel.toLowerCase()}</Button>
                </div>}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${formId}-discount`} className={labelText}>Discount</label>
            <div className="flex items-center gap-2">
              <Segmented aria-label="Discount type" className="shrink-0" value={form.discountType} onChange={(discountType) => change({ discountType })}
                options={[{ id: 'percent', label: '% off' }, { id: 'inr', label: '₹ off' }]} />
              <input id={`${formId}-discount`} type="number" inputMode="decimal" required step="any" min={0} max={percent ? 100 : undefined}
                className={`${control} w-full min-w-0 flex-1 px-3 tabular-nums`} value={form.discountValue}
                onChange={(event) => change({ discountValue: event.target.value })} />
            </div>
          </div>
          {selected.length >= MENU_BUNDLE_MIN_LINES && validDiscount && (
            <div className="flex items-center gap-3 rounded-lg bg-paper p-3 tabular-nums" aria-live="polite">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{title} price {formatInr(price)}</p>
                <p className="text-[13px]/[19px] text-body">Guests save {formatInr(savings)}. {formatInr(subtotal)} if bought separately.</p>
              </div>
              {subtotal > 0 && <StatusPill variant="active" dot={false} label={`${Math.round((savings / subtotal) * 100)}% off`} />}
            </div>
          )}
          <SwitchRow title={`Show on ${place}`} hint="Guests can see and order it" checked={form.isAvailable} onChange={(isAvailable) => change({ isAvailable })} />
        </fieldset>
      </form>
    </CatalogDialog>
  );
}

export function QuickCommerceCombosPanel({ hub, bundleTabLabel, refresh }: {
  hub: Hub; bundleTabLabel: string; refresh: (message?: string) => Promise<void>;
}) {
  const mobile = useIsMobile();
  const { combos, unresolvedCombos: unresolved, canManage, copy } = hub;
  const bundle = bundleSingular(bundleTabLabel);
  const title = capitalize(bundle);
  const plural = bundleTabLabel.toLowerCase();
  const label = copy.itemLabelPlural.toLowerCase();
  const place = copy.productName.toLowerCase();
  const [editor, setEditor] = useState<MenuCombo | 'create' | null>(null);
  const [deleting, setDeleting] = useState<Pick<MenuCombo, 'id' | 'name'> | null>(null);
  const { busy, error, setError, run } = useMutation();
  const canCreate = hub.counts.total > 0;
  const askDelete = (combo: Pick<MenuCombo, 'id' | 'name'>) => { setError(''); setEditor(null); setDeleting(combo); };

  const toggle = (combo: MenuCombo) => (
    <ToggleSwitch checked={combo.isAvailable} label={`Show ${combo.name} on ${place}`} text={mobile ? undefined : combo.isAvailable ? 'Active' : 'Hidden'}
      disabled={!canManage || busy}
      onChange={(isAvailable) => void run(async () => {
        await updateMenuCombo(hub.locationId, combo.id, { isAvailable });
        await refresh(`${title} ${isAvailable ? 'shown' : 'hidden'}`);
      })} />
  );
  const menu = (combo: MenuCombo) => canManage && (
    <CatalogActionMenu className={rowIcon} ariaLabel={`More actions for ${combo.name}`} title={combo.name} actions={[
      ...(mobile ? [{ label: `Edit ${bundle}`, icon: <Pencil aria-hidden />, onClick: () => setEditor(combo) }] : []),
      { label: `Delete ${bundle}`, icon: <Trash2 aria-hidden />, danger: true, onClick: () => askDelete(combo) },
    ]} />
  );

  return (
    <>
      {canManage && <TabAction><Button disabled={!canCreate} onClick={() => setEditor('create')}><Plus aria-hidden />Add {bundle}</Button></TabAction>}
      {error && !deleting && <Alert variant="error">{error}</Alert>}
      {unresolved.map((combo) => (
        <Alert key={combo.id} variant="warning">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p><strong>{combo.name}</strong> is hidden from guests. {combo.reason}</p>
            {canManage && <Button size="sm" variant="danger" onClick={() => askDelete(combo)}>Delete {bundle}</Button>}
          </div>
        </Alert>
      ))}
      {(combos.length > 0 || !unresolved.length) && (
        <CatalogTable label={bundleTabLabel}
          empty={combos.length ? undefined : (
            <EmptyState icon={<Layers />} title={`No ${plural} yet`} description={!canManage ? `A manager can add ${plural}.`
              : canCreate ? `Group ${MENU_BUNDLE_MIN_LINES}–${MENU_BUNDLE_MAX_LINES} ${label} and offer a discount in % or ₹.`
              : `Add at least ${MENU_BUNDLE_MIN_LINES} available ${label} with prices first.`} />
          )}
          rows={combos.map((combo) => (
            <li key={combo.id} className="flex items-center gap-1 py-3 pr-1 pl-3">
              <button type="button" disabled={!canManage} onClick={() => setEditor(combo)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <ComboThumb lines={combo.lines} name={combo.name} className="h-11 w-[52px]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{combo.name}</span>
                  <span className="line-clamp-2 text-[13px]/[18px] text-muted">{includes(combo)}</span>
                  <span className="block text-[13px]/[18px] text-muted tabular-nums">
                    <strong className="font-semibold text-ink">{formatInr(combo.comboPriceInr)}</strong>
                    {combo.savingsInr > 0 && `, saves ${formatInr(combo.savingsInr)}`}{!combo.isAvailable && ' · Hidden'}
                  </span>
                </span>
              </button>
              {toggle(combo)}{menu(combo)}
            </li>
          ))}>
          <thead className={headCells}>
            <tr>
              <th scope="col">{title}</th>
              <th scope="col">Includes</th>
              <th scope="col" className="text-right">Separately</th>
              <th scope="col" className="text-right">{title} price</th>
              <th scope="col">Status</th>
              {canManage && <th scope="col" className="text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className={bodyCells}>
            {combos.map((combo) => (
              <tr key={combo.id}>
                <td><div className="flex items-center gap-3"><ComboThumb lines={combo.lines} name={combo.name} className="h-9 w-11" /><strong>{combo.name}</strong></div></td>
                <td>{includes(combo)}</td>
                <td className="text-right whitespace-nowrap">{formatInr(combo.subtotalInr)}</td>
                <td className="text-right whitespace-nowrap">
                  <strong className="block">{formatInr(combo.comboPriceInr)}</strong>
                  {combo.savingsInr > 0 && <span className="text-[13px]/[18px] text-muted">Saves {formatInr(combo.savingsInr)}</span>}
                </td>
                <td>{toggle(combo)}</td>
                {canManage && (
                  <td><div className="flex justify-end gap-1.5">
                    <IconButton className={rowIcon} aria-label={`Edit ${combo.name}`} onClick={() => setEditor(combo)}><Pencil aria-hidden /></IconButton>
                    {menu(combo)}
                  </div></td>
                )}
              </tr>
            ))}
          </tbody>
        </CatalogTable>
      )}
      {canManage && editor && (
        <ComboDialog hub={hub} combo={editor === 'create' ? undefined : editor} bundle={bundle} onClose={() => setEditor(null)}
          onDelete={() => editor !== 'create' && askDelete(editor)}
          onSuccess={(message) => { setEditor(null); void refresh(message); }} />
      )}
      <ConfirmDialog open={Boolean(deleting)} title={`Delete ${bundle}?`} confirmLabel={`Delete ${bundle}`} busy={busy}
        onClose={() => { setDeleting(null); setError(''); }}
        onConfirm={() => deleting && void run(async () => {
          await deleteMenuCombo(hub.locationId, deleting.id);
          setDeleting(null);
          await refresh(`${title} removed`);
        }, `Could not delete ${bundle}. Try again.`)}>
        Delete <strong>{deleting?.name}</strong> from your {place}? This cannot be undone. The individual {label} will stay on the {place}.
        {error && <Alert variant="error" className="mt-3">{error}</Alert>}
      </ConfirmDialog>
    </>
  );
}
