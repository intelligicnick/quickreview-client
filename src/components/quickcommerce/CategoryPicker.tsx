import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown, Folder, FolderPlus, Layers } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatCount } from '../../lib/catalog-copy';
import type { Hub, MenuCategory } from '../../pages/QuickMenuPage';
import { Button, useIsMobile } from '../ui';
import { CatalogDialog } from './CatalogDialog';
import { control, labelText, SearchInput } from './catalog-ui';

const STEP = 40;
const CHIPS = 4;

/** Categories with the most items first; ties keep menu order. */
export const byMostItems = (categories: MenuCategory[]) => [...categories].sort((a, b) => b.itemCount - a.itemCount);

type ListProps = {
  hub: Hub;
  selected: string;
  onSelect: (id: string) => void;
  /** Filter mode: offers "All" and groups categories by item count. */
  filter?: boolean;
  className?: string;
};

/** Searchable category list that renders long lists in parts. */
export function CategoryList({ hub, selected, onSelect, filter, className }: ListProps) {
  const mobile = useIsMobile();
  const { copy } = hub;
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(STEP);
  const list = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const query = search.trim().toLowerCase();
  const ordered = useMemo(() => (filter ? byMostItems(hub.categories) : hub.categories), [hub.categories, filter]);
  const matches = useMemo(() => (query ? ordered.filter((c) => c.name.toLowerCase().includes(query)) : ordered), [ordered, query]);
  const remaining = matches.length - shown;
  const plural = copy.categoryLabelPlural.toLowerCase();

  useEffect(() => {
    const target = more.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setShown((n) => n + STEP);
    }, { root: list.current, rootMargin: '120px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [shown, matches]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    const inSearch = event.target instanceof HTMLInputElement;
    if (event.key === 'Enter' && inSearch) {
      event.preventDefault();
      if (query && matches.length === 1) onSelect(matches[0]!.id);
      else list.current?.querySelector('button')?.focus();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const rows = [...(list.current?.querySelectorAll('button') ?? [])];
      const at = rows.indexOf(document.activeElement as HTMLButtonElement);
      rows[Math.max(0, Math.min(rows.length - 1, at + (event.key === 'ArrowDown' ? 1 : -1)))]?.focus();
    }
  }

  const row = (id: string, name: string, count?: number) => (
    <button type="button" aria-pressed={id === selected} onClick={() => onSelect(id)}
      className={cn('flex min-h-12 w-full shrink-0 items-center gap-2.5 rounded-md px-3 text-left text-[15px] text-ink md:min-h-10 md:text-sm',
        id === selected && id ? 'bg-blue-50 font-semibold text-brand-dark!' : 'hover:bg-paper',
        id ? 'font-medium' : 'font-semibold')}>
      <span className="min-w-0 flex-1 truncate" title={name}>{name}</span>
      {count !== undefined && <span className="text-[13px] font-normal text-muted tabular-nums">{formatCount(count)}</span>}
      {id === selected && id && <Check size={16} aria-hidden />}
    </button>
  );
  const heading = (text: string) => <p className="px-3 pt-2 pb-1 text-xs/[17px] font-medium text-muted">{text}</p>;

  return (
    <div className="flex min-h-0 flex-col" onKeyDown={onKeyDown}>
      <div className="shrink-0 pb-2 md:border-b md:border-line md:px-3 md:pt-3">
        <SearchInput compact label={`Search ${plural}`} value={search} autoFocus={!mobile}
          onChange={(e) => { setSearch(e.target.value); setShown(STEP); if (list.current) list.current.scrollTop = 0; }} />
      </div>
      <div ref={list} role="group" aria-label={copy.categoryLabelPlural}
        className={cn('min-h-0 overflow-y-auto overscroll-contain max-md:-mx-3 md:p-1', className ?? 'max-h-[52dvh] md:max-h-[300px]')}>
        {filter && !query && row('', `All ${plural}`)}
        {matches.slice(0, shown).map((c, i) => (
          <Fragment key={c.id}>
            {filter && i === 0 && c.itemCount > 0 && heading(`With ${copy.itemLabelPlural.toLowerCase()}`)}
            {filter && !c.itemCount && (i === 0 || matches[i - 1]!.itemCount > 0) && heading('Empty')}
            {row(c.id, c.name, filter ? c.itemCount : undefined)}
          </Fragment>
        ))}
        {remaining > 0 && (
          <button ref={more} type="button" onClick={() => setShown(shown + STEP)}
            className="min-h-11 w-full rounded-md px-3 text-[13px] font-semibold text-brand-dark hover:bg-paper md:min-h-10">
            Show more ({formatCount(shown)} of {formatCount(matches.length)})
          </button>
        )}
        {!matches.length && <p role="status" className="px-3 py-6 text-center text-sm text-muted">{query ? `No ${plural} match “${search.trim()}”.` : `No ${plural} yet.`}</p>}
      </div>
    </div>
  );
}

/** Floating panel anchored to its relatively positioned parent. */
function Popover({ onClose, align = 'left', children }: { onClose: () => void; align?: 'left' | 'right'; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const anchor = ref.current?.parentElement;
    const outside = (event: Event) => {
      if (event.target instanceof Node && !anchor?.contains(event.target)) close.current();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  return (
    <div ref={ref} role="dialog" aria-label="Choose a category"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        ref.current?.parentElement?.querySelector('button')?.focus();
        onClose();
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !ref.current?.parentElement?.contains(e.relatedTarget)) onClose();
      }}
      className={cn('absolute top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-line bg-white shadow-(--shadow-menu-and-sheet)',
        align === 'right' ? 'right-0 w-[340px]' : 'left-0 w-[340px]')}>
      {children}
    </div>
  );
}

type FilterProps = {
  hub: Hub;
  selected: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onManage: () => void;
};

/** State shared by the desktop dropdown and the chip row. */
export function useCategoryFilter(hub: Hub, selected: string, onSelect: (id: string) => void) {
  const [open, setOpen] = useState<'dropdown' | 'more' | null>(null);
  const [pinned, setPinned] = useState('');
  const top = useMemo(() => byMostItems(hub.categories).slice(0, CHIPS), [hub.categories]);
  const byId = (id: string) => (id ? hub.categories.find((c) => c.id === id) : undefined);
  const current = byId(selected);
  const lead = current && !top.includes(current) ? current : byId(pinned);
  const chips = lead ? [lead, ...top.filter((c) => c !== lead)].slice(0, CHIPS) : top;
  return {
    open, setOpen, chips, current,
    choose: (id: string) => { setOpen(null); setPinned(id); onSelect(id); },
  };
}
type FilterState = ReturnType<typeof useCategoryFilter>;

function FilterList({ hub, selected, state, onCreate }: FilterProps & { state: FilterState }) {
  return (
    <>
      <CategoryList filter hub={hub} selected={selected} onSelect={state.choose} />
      {hub.canManage && (
        <div className="border-t border-line px-3 py-2">
          <Button variant="link" onClick={() => { state.setOpen(null); onCreate(); }}><FolderPlus aria-hidden />{hub.copy.addCategory}</Button>
        </div>
      )}
    </>
  );
}

/** Category button: a dropdown on desktop, a bottom sheet on phones. */
export function CategoryFilterButton(props: FilterProps & { state: FilterState }) {
  const { hub, selected, state, onCreate, onManage } = props;
  const mobile = useIsMobile();
  const open = state.open === 'dropdown';
  const name = state.current?.name ?? `All ${hub.copy.categoryLabelPlural.toLowerCase()}`;
  const act = (fn: () => void) => () => { state.setOpen(null); fn(); };
  return (
    <div className="relative min-w-0">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`${hub.copy.categoryLabel}: ${name}`}
        onClick={() => state.setOpen(open ? null : 'dropdown')}
        className="flex min-h-12 w-full items-center gap-2 rounded-lg border border-(--color-control-border) bg-white px-3.5 text-left text-[15px] font-semibold text-ink hover:bg-paper md:min-h-9 md:min-w-[190px] md:px-3 md:text-sm md:font-medium">
        <Folder aria-hidden className="size-5 text-muted md:size-4" />
        <span className="min-w-0 flex-1 truncate md:max-w-[150px]">{name}</span>
        <span className="text-sm font-normal text-muted tabular-nums md:text-[13px]">{formatCount(state.current?.itemCount ?? hub.categories.length)}</span>
        <ChevronDown aria-hidden className="size-5 text-muted md:size-4" />
      </button>
      {open && (mobile ? (
        <CatalogDialog sheet title={hub.copy.categoryLabel} onClose={() => state.setOpen(null)} footer={<>
          <Button variant="secondary" onClick={act(onManage)}>{hub.canManage ? 'Manage all' : 'View all'}</Button>
          {hub.canManage && <Button onClick={act(onCreate)}><FolderPlus aria-hidden />{hub.copy.addCategory}</Button>}
        </>}>
          <div className="border-b border-line max-md:-mx-4 max-md:px-4">
            <CategoryList filter hub={hub} selected={selected} onSelect={state.choose} className="max-h-[56dvh]" />
          </div>
        </CatalogDialog>
      ) : <Popover onClose={() => state.setOpen(null)}><FilterList {...props} /></Popover>)}
    </div>
  );
}

/** One-line chip row: All, the four largest categories, then "+N more". */
export function CategoryChips(props: FilterProps & { state: FilterState }) {
  const { hub, selected, onSelect, onManage, state } = props;
  const hidden = hub.categories.length - state.chips.length;
  const chip = (id: string, name: string, count: number) => (
    <button key={id} type="button" aria-pressed={id === selected} title={`${name} (${formatCount(count)})`} aria-label={`${name} (${formatCount(count)})`} onClick={() => onSelect(id)}
      className={cn('inline-flex h-8 max-w-[170px] items-center rounded-full border px-2.5 text-[13px]/[18px] font-semibold whitespace-nowrap',
        id ? 'min-w-0' : 'shrink-0',
        id === selected ? 'border-brand bg-brand text-white' : 'border-(--color-control-border) bg-white text-body hover:bg-paper')}>
      <span className="truncate">{name}</span><span className="shrink-0 whitespace-pre"> ({formatCount(count)})</span>
    </button>
  );
  return (
    <div className="flex items-center gap-1.5 border-b border-line px-4 pb-3.5" role="group" aria-label={`Filter by ${hub.copy.categoryLabel.toLowerCase()}`}>
      <div className="flex min-w-0 items-center gap-1.5">
        {chip('', 'All', hub.counts.total)}
        {state.chips.map((c) => chip(c.id, c.name, c.itemCount))}
      </div>
      {hidden > 0 && (
        <div className="relative shrink-0">
          <button type="button" aria-haspopup="dialog" aria-expanded={state.open === 'more'}
            aria-label={`+${formatCount(hidden)} more ${hub.copy.categoryLabelPlural.toLowerCase()}`}
            onClick={() => state.setOpen(state.open === 'more' ? null : 'more')}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-brand/35 bg-blue-50 pr-2.5 pl-3 text-[13px]/[18px] font-semibold whitespace-nowrap text-brand-dark">
            +{formatCount(hidden)} more<ChevronDown size={14} aria-hidden />
          </button>
          {state.open === 'more' && <Popover align="right" onClose={() => state.setOpen(null)}><FilterList {...props} /></Popover>}
        </div>
      )}
      <Button variant="ghost" className="ml-auto shrink-0 md:min-h-8! md:px-2!" onClick={onManage}>
        <Layers aria-hidden />{hub.canManage ? 'Manage' : 'View all'}
      </Button>
    </div>
  );
}

/** Form field for choosing one category. */
export function CategoryField({ hub, selected, onSelect, open, setOpen }: {
  hub: Hub; selected?: MenuCategory; onSelect: (id: string) => void; open: boolean; setOpen: (open: boolean) => void;
}) {
  const mobile = useIsMobile();
  const trigger = useRef<HTMLButtonElement>(null);
  const label = hub.copy.categoryLabel;
  const text = selected?.name ?? `Choose ${label.toLowerCase()}`;
  const choose = (id: string) => { onSelect(id); setOpen(false); trigger.current?.focus(); };
  return (
    <div className="flex min-w-0 flex-col gap-1.5" onKeyDown={(e) => {
      if (open && !mobile && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    }}>
      <span className={labelText}>{label}</span>
      <button ref={trigger} type="button" aria-expanded={open} aria-label={`${label}: ${text}`} onClick={() => setOpen(!open)}
        className={cn(control, 'flex w-full items-center gap-2 px-3 text-left')}>
        <span className={cn('min-w-0 flex-1 truncate', !selected && 'text-muted')}>{text}</span>
        <ChevronDown size={16} aria-hidden className={cn('text-body', open && 'rotate-180')} />
      </button>
      {open && (mobile ? (
        <CatalogDialog sheet title={label} onClose={() => setOpen(false)}>
          <CategoryList hub={hub} selected={selected?.id ?? ''} onSelect={choose} className="max-h-[60dvh]" />
        </CatalogDialog>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line">
          <CategoryList hub={hub} selected={selected?.id ?? ''} onSelect={choose} className="max-h-56" />
        </div>
      ))}
    </div>
  );
}
