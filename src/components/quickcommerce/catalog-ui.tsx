import { createContext, useContext, useEffect, useMemo, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Search } from 'lucide-react';
import { api, ApiError, mediaSrc } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatCount } from '../../lib/catalog-copy';
import { filterMenuCatalog } from '../../lib/menu-pricing';
import type { Hub, MenuItem } from '../../pages/QuickMenuPage';
import { IconButton, MobileActionBar, useIsMobile } from '../ui';
import { ToggleSwitch } from './ToggleSwitch';

export const card = 'min-w-0 rounded-xl border border-line bg-white';
export const labelText = 'text-[13px]/[18px] font-medium text-body';
export const control = 'min-h-12 rounded-lg border border-(--color-control-border) bg-white text-base text-ink placeholder:text-muted disabled:cursor-not-allowed disabled:bg-paper disabled:text-muted md:min-h-10 md:text-sm';
export const rowIcon = 'md:size-8!';
// Local table styles: the shared .ui-table layer can lose to the base reset depending on load order.
export const table = 'w-full border-separate border-spacing-0 text-left text-sm text-body tabular-nums [&_strong]:font-semibold [&_strong]:text-ink';
export const headCells = '[&_th]:border-b [&_th]:border-line [&_th]:bg-(--color-table-header) [&_th]:px-3 [&_th]:py-2.5 [&_th]:text-xs/[18px] [&_th]:font-medium [&_th]:whitespace-nowrap [&_th]:text-muted [&_th:first-child]:pl-4 [&_th:last-child]:pr-4';
export const bodyCells = '[&_td]:border-b [&_td]:border-line [&_td]:px-3 [&_td]:py-2 [&_td]:align-middle [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_tr:last-child>td]:border-b-0 [&_tr:hover]:bg-paper';

export const menuBase = (hub: Pick<Hub, 'locationId'>) => `/api/locations/${hub.locationId}/quickmenu`;
export const errorText = (err: unknown, fallback = 'Couldn’t save. Check your connection and try again.') =>
  err instanceof ApiError && err.message ? err.message : fallback;
export const itemPhoto = (item: { imageUrls?: string[]; imageUrl?: string | null }) => item.imageUrls?.[0] || item.imageUrl || null;

/** Table on desktop, list on phones. */
export function CatalogTable({ label, children, rows, empty, bare }: { label: string; children: ReactNode; rows: ReactNode; empty?: ReactNode; bare?: boolean }) {
  const mobile = useIsMobile();
  if (empty) return <>{empty}</>;
  return (
    <div className={cn('min-w-0 overflow-hidden', !bare && card)}>
      {mobile ? <ul aria-label={label} className="divide-y divide-line text-[15px]/[22px]">{rows}</ul>
        : <div className="overflow-x-auto"><table aria-label={label} className={table}>{children}</table></div>}
    </div>
  );
}

/** Slot in the desktop page header for the current tab's main action. */
export const HeaderSlot = createContext<HTMLElement | null>(null);

export function TabAction({ children }: { children: ReactNode }) {
  const slot = useContext(HeaderSlot);
  if (useIsMobile()) return <MobileActionBar>{children}</MobileActionBar>;
  return slot ? createPortal(children, slot) : null;
}

export function Thumb({ src, className = 'h-11 w-[52px] md:h-9 md:w-11' }: { src?: string | null; className?: string }) {
  const [broken, setBroken] = useState('');
  const resolved = mediaSrc(src);
  return resolved && broken !== src ? (
    <img src={resolved} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBroken(src!)}
      className={cn('shrink-0 rounded-md object-cover', className)} />
  ) : (
    <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-md bg-paper text-muted inset-ring inset-ring-line/60', className)}>
      <ImageIcon size={16} />
    </span>
  );
}

export function SearchInput({ label, className, compact, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; compact?: boolean }) {
  return (
    <div className={cn('relative min-w-0', className)}>
      <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input type="search" aria-label={label} placeholder={label} maxLength={120}
        className={cn(control, 'block w-full pr-3 pl-9', compact && 'max-md:min-h-11 md:min-h-9!')} {...props} />
    </div>
  );
}

export function FilterSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className="h-9 max-w-full rounded-lg border border-(--color-control-border) bg-white px-2 text-sm font-medium text-ink" />;
}

export function FieldGroup({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span className={labelText}>{label}</span>
      {children}
    </label>
  );
}

export function SwitchRow({ title, hint, checked, onChange, disabled }: {
  title: string; hint: string; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{title}</p>
        <p className="text-[13px]/[19px] text-muted">{hint}</p>
      </div>
      <ToggleSwitch label={title} checked={checked} onChange={onChange} disabled={disabled} />
    </div>
  );
}

export function Pager({ page, size, total, noun, onPage, sizes, onSize, className }: {
  page: number; size: number; total: number; noun?: string; onPage: (page: number) => void;
  sizes?: number[]; onSize?: (size: number) => void; className?: string;
}) {
  const mobile = useIsMobile();
  const pages = Math.max(1, Math.ceil(total / size));
  const first = (page - 1) * size;
  const start = Math.max(1, Math.min(page - 1, pages - 2));
  const variant = mobile ? 'ghost' : 'secondary';
  return (
    <nav aria-label="Pagination" className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]/[19px] text-muted',
      !mobile && 'border-t border-line px-4 py-3', className)}>
      <span className="mr-auto tabular-nums" aria-live="polite">
        {formatCount(first + 1)}–{formatCount(Math.min(total, first + size))} of {formatCount(total)}{noun && ` ${noun}`}
      </span>
      {!mobile && sizes && (
        <label className="flex items-center gap-2">Rows per page
          <select className="h-8 rounded-lg border border-(--color-control-border) bg-white px-1.5 font-medium text-ink"
            value={size} onChange={(e) => onSize?.(Number(e.target.value))}>
            {sizes.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      )}
      <div className="flex items-center gap-2">
        <IconButton variant={variant} className={rowIcon} aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft aria-hidden /></IconButton>
        {!mobile && sizes && Array.from({ length: Math.min(3, pages) }, (_, i) => start + i).map((n) => (
          <button key={n} type="button" aria-current={n === page ? 'page' : undefined} aria-label={`Page ${n}`} onClick={() => onPage(n)}
            className={cn('h-8 min-w-8 rounded-lg border px-2 font-semibold tabular-nums',
              n === page ? 'border-brand bg-brand text-white' : 'border-(--color-control-border) bg-white text-body hover:bg-paper')}>{n}</button>
        ))}
        <IconButton variant={variant} className={rowIcon} aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight aria-hidden /></IconButton>
      </div>
    </nav>
  );
}

export function useDebounced(value: string, delay = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (value === settled) return;
    const timer = setTimeout(() => setSettled(value), value ? delay : 0);
    return () => clearTimeout(timer);
  }, [value, settled, delay]);
  return settled;
}

type ItemQuery = {
  q?: string;
  categoryId?: string;
  availability?: string;
  featured?: boolean;
  type?: string;
  page: number;
  limit: number;
};
type ItemPage = { items: MenuItem[]; total: number };

/** One page of items: filtered locally for small catalogues, from the server for large ones. */
export function useCatalogItems(hub: Hub, { q = '', categoryId = '', availability = '', featured, type = '', page, limit }: ItemQuery) {
  const [remote, setRemote] = useState<ItemPage>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(!hub.complete);
  const [attempt, setAttempt] = useState(0);

  const local = useMemo(() => {
    if (!hub.complete) return undefined;
    const matches = filterMenuCatalog(hub.categories, q, categoryId || 'all')
      .flatMap((c) => c.items)
      .filter((item) => (!availability || item.isAvailable === (availability === 'available'))
        && (featured === undefined || Boolean(item.isFeatured) === featured)
        && (!type || item.isNonVeg === (type === 'nonveg')));
    return { items: matches.slice((page - 1) * limit, page * limit), total: matches.length };
  }, [hub, q, categoryId, availability, featured, type, limit, page]);

  useEffect(() => {
    setError('');
    if (hub.complete) { setPending(false); return; }
    let current = true;
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (q) params.set('q', q);
    if (categoryId) params.set('categoryId', categoryId);
    if (availability) params.set('availability', availability);
    if (featured !== undefined) params.set('featured', String(featured));
    if (type) params.set('type', type);
    setPending(true);
    const timer = setTimeout(() => void api<ItemPage>(`${menuBase(hub)}/items?${params}`).then((data) => {
      if (!current) return;
      setRemote(data);
      setPending(false);
    }).catch((err) => {
      if (!current) return;
      setRemote(undefined);
      setPending(false);
      setError(errorText(err, 'Check your connection and try again.'));
    }), 0);
    return () => { current = false; clearTimeout(timer); };
  }, [hub, q, categoryId, availability, featured, type, limit, page, attempt]);

  const result = local ?? remote;
  return {
    items: result?.items ?? [],
    total: result?.total ?? 0,
    loaded: Boolean(result),
    loading: !result && !error,
    pending,
    error,
    retry: () => setAttempt((n) => n + 1),
  };
}

/** Runs one mutation at a time and keeps its error for display. */
export function useMutation() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(task: () => Promise<unknown>, fallback?: string) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await task();
      return true;
    } catch (err) {
      setError(errorText(err, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}
