import {
  BarChart3, CalendarClock, CreditCard, FileText, IdCard, Inbox, IndianRupee, LayoutDashboard, MapPin,
  Package, Palette, Plus, QrCode, Receipt, Repeat2, ScanLine, Search, Settings, Share2, ShoppingBag,
  Star, Store, UserPlus, Users, UtensilsCrossed, X, type LucideIcon,
} from 'lucide-react';
import {
  useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { loadLocationBilling } from '../lib/location-billing';
import { useAuth } from '../lib/auth';
import { cn } from '../lib/cn';
import { formatInr } from '../lib/crm/format';
import { crmPath, customerPath, docPath } from '../lib/crm/paths';
import { searchCrm } from '../lib/crm/search';
import { fetchCrmState } from '../lib/crm/server-sync';
import type { CrmState } from '../lib/crm/types';
import { initialsFromName } from '../lib/initials';
import { useLocationContext, type LocationOption } from '../lib/location-context';
import { isMerchantPathVisible, isMerchantProductLive } from '../lib/merchant-product-visibility';
import { isProductAccessLive, type ProductAccessLike } from '../lib/product-access';
import { formatMenuItemPrice } from '../lib/menu-pricing';
import type { MenuItem } from '../pages/QuickMenuPage';

const placeholder = 'Search customers, quotes, sales, menu items';
const DESKTOP = '(min-width: 768px)';
const GROUP_LIMIT = 5;

type Anchor = RefObject<HTMLButtonElement | null>;
type Option = {
  id: string;
  group?: string;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  current?: boolean;
  trailing?: ReactNode;
  onSelect: () => void;
};

/** Shared combobox dialog: anchored popup from 768px, modal overlay or bottom sheet below. */
export function SearchPicker({ anchor, business, query, onQuery, onClose, options, status, onRetry }: {
  anchor: Anchor;
  business?: boolean;
  query: string;
  onQuery: (query: string) => void;
  onClose: () => void;
  options: Option[];
  status?: string;
  onRetry?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const list = useId();
  const [highlight, setHighlight] = useState<string>();
  // Hold the sheet steady while filtering a long list.
  const [tall] = useState(() => business && options.length > 3);
  const fallback = business ? Math.max(0, options.findIndex((option) => option.current)) : 0;
  const index = highlight ? options.findIndex((option) => option.id === highlight) : -1;
  const active = index >= 0 ? index : fallback;
  const activeId = options[active] ? `${list}-${active}` : undefined;
  const label = business ? 'Switch business' : 'Search';
  const hint = business ? 'Search businesses' : placeholder;

  useLayoutEffect(() => { closeRef.current = onClose; });

  useLayoutEffect(() => {
    const panel = dialog.current!;
    const button = anchor.current!;
    const desktop = window.matchMedia(DESKTOP);
    const viewport = window.visualViewport;
    function position() {
      if (!button.getClientRects().length) {
        closeRef.current();
        return;
      }
      const rect = button.getBoundingClientRect();
      const width = business ? 300 : 480;
      const top = business ? rect.bottom + 8 : Math.max(4, rect.top - 12);
      const left = Math.min(rect.left - (business ? 0 : 12), window.innerWidth - width - 12);
      const height = viewport?.height ?? window.innerHeight;
      const keyboard = viewport ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      panel.style.setProperty('--picker-top', `${top}px`);
      panel.style.setProperty('--picker-left', `${Math.max(12, left)}px`);
      panel.style.setProperty('--picker-height', `${height}px`);
      panel.style.setProperty('--picker-bottom', `${keyboard}px`);
    }
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    position();
    panel.showModal();
    // Keep the mobile keyboard out of the way until someone asks to filter locations.
    (business && !desktop.matches ? heading : input).current?.focus({ preventScroll: true });
    window.addEventListener('resize', position);
    viewport?.addEventListener('resize', position);
    viewport?.addEventListener('scroll', position);
    return () => {
      window.removeEventListener('resize', position);
      viewport?.removeEventListener('resize', position);
      viewport?.removeEventListener('scroll', position);
      document.body.style.overflow = overflow;
      panel.close();
      button.focus({ preventScroll: true });
    };
  }, [anchor, business]);

  useEffect(() => {
    const box = scroller.current;
    const row = activeId ? document.getElementById(activeId) : null;
    if (!box || !row) return;
    const outer = box.getBoundingClientRect();
    const inner = row.getBoundingClientRect();
    if (active === 0) box.scrollTop = 0;
    else if (inner.top < outer.top) box.scrollTop -= outer.top - inner.top + 28;
    else if (inner.bottom > outer.bottom) box.scrollTop += inner.bottom - outer.bottom;
  }, [active, activeId, query]);

  function choose(option: Option) {
    onClose();
    option.onSelect();
  }

  function onInputKey(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !options.length) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      choose(options[active]!);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHighlight(options[(active + step + options.length) % options.length]!.id);
    }
  }

  function onDialogKey(event: ReactKeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('input, button'))
      .filter((el) => el.getClientRects().length);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    const focused = document.activeElement;
    if (event.shiftKey && (focused === first || !focusable.includes(focused as HTMLElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && focused === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const groups: { name?: string; rows: { option: Option; i: number }[] }[] = [];
  options.forEach((option, i) => {
    const last = groups[groups.length - 1];
    if (last && last.name === option.group) last.rows.push({ option, i });
    else groups.push({ name: option.group, rows: [{ option, i }] });
  });

  const renderRow = ({ option, i }: { option: Option; i: number }) => (
    <div
      key={option.id}
      id={`${list}-${i}`}
      role="option"
      aria-selected={i === active}
      aria-current={option.current || undefined}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => choose(option)}
      className={cn(
        'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg md:min-h-10 md:gap-2.5 md:px-2.5 md:py-1.5',
        business ? 'px-1 py-2.5' : 'px-2.5 py-2',
        i === active ? (business && index < 0 ? 'md:bg-blue-50' : 'bg-blue-50') : 'hover:bg-paper',
      )}
    >
      {option.icon}
      <div className="min-w-0 flex-1">
        <div className={cn('truncate text-[15px] leading-[22px] text-ink md:text-sm md:font-medium', business ? 'font-semibold' : 'font-medium')}>
          {option.title}
          {option.current && <span className="sr-only"> (current)</span>}
        </div>
        {option.subtitle && <div className="truncate text-[13px] leading-[19px] text-muted md:text-xs">{option.subtitle}</div>}
      </div>
      {option.trailing}
    </div>
  );

  const message = status || (!options.length ? (business ? 'No matching businesses or locations.' : 'No matches found.') : '');

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      aria-modal="true"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={onDialogKey}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className={cn(
        'fixed inset-auto left-0 m-0 w-full open:flex open:flex-col max-w-none overflow-hidden border-0 bg-white p-0 text-ink shadow-[var(--shadow-menu-and-sheet)] backdrop:bg-ink/45',
        'md:top-[var(--picker-top)] md:bottom-auto md:left-[var(--picker-left)] md:max-h-[min(520px,calc(100dvh-var(--picker-top)-12px))] md:rounded-xl md:border md:border-line md:backdrop:bg-transparent',
        business
          ? 'bottom-[var(--picker-bottom)] max-h-[min(85dvh,var(--picker-height))] rounded-t-[16px] md:w-[300px]'
          : 'top-0 max-h-[var(--picker-height)] rounded-b-[16px] md:w-[480px]',
      )}
    >
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col md:gap-0.5 md:p-2',
          business ? 'gap-3.5 px-4 pt-2 pb-[max(2rem,env(safe-area-inset-bottom))]' : 'gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-4',
        )}
      >
        {business && (
          <>
            <div aria-hidden className="h-1 w-9 shrink-0 self-center rounded-sm bg-[var(--color-control-border)] md:hidden" />
            <h2 ref={heading} tabIndex={-1} className="shrink-0 text-[17px] leading-[25px] font-semibold outline-none! md:hidden">{label}</h2>
          </>
        )}
        <div className="flex shrink-0 items-center gap-1 md:px-1 md:pt-1 md:pb-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-[var(--color-control-border)] bg-white px-3 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
            <Search aria-hidden size={16} className="shrink-0 text-muted" />
            <input
              ref={input}
              type="text"
              role="combobox"
              aria-label={hint}
              aria-expanded="true"
              aria-controls={list}
              aria-autocomplete="list"
              aria-activedescendant={activeId}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              maxLength={120}
              placeholder={hint}
              value={query}
              onChange={(event) => { setHighlight(undefined); onQuery(event.target.value); }}
              onKeyDown={onInputKey}
              className="h-[46px] min-w-0 flex-1 bg-transparent text-base text-ellipsis text-ink outline-none! placeholder:text-muted md:h-[38px] md:text-sm"
            />
          </div>
          {!business && (
            <button type="button" aria-label="Close search" onClick={onClose} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-body hover:bg-paper md:hidden">
              <X size={20} aria-hidden />
            </button>
          )}
        </div>
        <div ref={scroller} className={cn('min-h-0 overflow-y-auto overscroll-contain', business && (tall ? 'max-md:h-[50dvh]' : 'max-md:min-h-[min(140px,20dvh)]'))}>
          <div role="listbox" aria-label={business ? 'Businesses and locations' : 'Search results'} id={list} className="flex flex-col gap-0.5">
            {groups.map((group, g) => group.name ? (
              <div key={group.name} role="group" aria-labelledby={`${list}-g${g}`} className="flex flex-col gap-0.5">
                <div id={`${list}-g${g}`} role="presentation" className="px-2.5 pt-2 pb-1 text-xs leading-[17px] font-medium text-muted">{group.name}</div>
                {group.rows.map(renderRow)}
              </div>
            ) : group.rows.map(renderRow))}
          </div>
          <div className={message ? 'flex flex-wrap items-center gap-x-3 px-2.5 py-2 text-sm text-muted' : ''}>
            <span role="status">{message}</span>
            {message && onRetry && (
              <button
                type="button"
                onClick={() => { input.current?.focus(); onRetry(); }}
                className="min-h-11 rounded font-semibold text-brand-dark hover:underline md:min-h-8"
              >
                Try again
              </button>
            )}
          </div>
        </div>
        {business && (
          <button
            type="button"
            onClick={onClose}
            className="h-12 shrink-0 rounded-lg border border-[var(--color-control-border)] bg-white text-[15px] font-semibold text-body hover:bg-paper md:hidden"
          >
            Close
          </button>
        )}
      </div>
    </dialog>
  );
}

type Products = Partial<Record<'quickReview' | 'quickMenu' | 'quickConnect' | 'quickDesign' | 'quickScan' | 'quickCrm', ProductAccessLike>>;
type Destination = { title: string; to: string; icon: LucideIcon; keywords?: string };

const CATALOGUE = '/app/quickcommerce?tab=primary';

const PAGES: Destination[] = [
  { title: 'Dashboard', to: '/app', icon: LayoutDashboard, keywords: 'home' },
  { title: 'QuickReview', to: '/app/quickreview', icon: Star, keywords: 'reviews' },
  { title: 'QuickConnect', to: '/app/quickconnect', icon: IdCard, keywords: 'business card contacts exchanged leads' },
  { title: 'QuickDesign', to: '/app/quickdesign', icon: Palette, keywords: 'poster design' },
  { title: 'QuickPick', to: '/app/quickcommerce', icon: ShoppingBag, keywords: 'catalogue catalog menu quickcommerce' },
  { title: 'CRM', to: crmPath(), icon: Users, keywords: 'quickcrm' },
  { title: 'QuickScan', to: '/app/quickscan', icon: ScanLine, keywords: 'scan card' },
  { title: 'Quick Revisit', to: '/app/quickcommerce/revisit', icon: Repeat2, keywords: 'rewards loyalty' },
  { title: 'QR codes & standees', to: '/app/qr', icon: QrCode },
  { title: 'Marketplace', to: '/app/marketplace', icon: Store, keywords: 'plugins' },
  { title: 'Plans & billing', to: '/app/subscription', icon: CreditCard, keywords: 'subscription payment' },
  { title: 'Settings', to: '/app/settings', icon: Settings, keywords: 'account profile' },
  { title: 'Businesses', to: '/app/businesses', icon: Store },
  { title: 'Locations', to: '/app/locations', icon: MapPin },
];

const REVIEW_PAGES: Destination[] = [
  { title: 'Review inbox', to: '/app/quickreview?tab=inbox', icon: Inbox, keywords: 'feedback messages' },
  { title: 'Review analytics', to: '/app/quickreview?tab=stats', icon: BarChart3, keywords: 'stats funnel' },
  { title: 'Review settings', to: '/app/quickreview?tab=settings', icon: Settings, keywords: 'quickreview' },
];

const CRM_PAGES: Destination[] = [
  { title: 'Customers', to: crmPath('customers'), icon: Users, keywords: 'crm' },
  { title: 'Quotations', to: crmPath('quotations'), icon: FileText, keywords: 'quotes crm' },
  { title: 'Sales', to: crmPath('sales'), icon: IndianRupee, keywords: 'deals crm' },
  { title: 'Invoices', to: crmPath('invoices'), icon: Receipt, keywords: 'crm' },
  { title: 'Follow-ups', to: crmPath('follow-ups'), icon: CalendarClock, keywords: 'follow ups followups crm' },
  { title: 'CRM products', to: crmPath('products'), icon: Package, keywords: 'services' },
  { title: 'CRM reports', to: crmPath('reports'), icon: BarChart3 },
  { title: 'CRM settings', to: crmPath('settings'), icon: Settings },
];

const RESTAURANT_PAGES: Destination[] = [
  { title: 'Live tables', to: '/app/quickcommerce/restaurant/live', icon: UtensilsCrossed, keywords: 'restaurant' },
  { title: 'Manage tables', to: '/app/quickcommerce/restaurant/tables', icon: UtensilsCrossed, keywords: 'restaurant' },
  { title: 'Restaurant settings', to: '/app/quickcommerce/restaurant/settings', icon: UtensilsCrossed },
];

const join = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');
const live = (access?: ProductAccessLike) => Boolean(access && isProductAccessLive(access));
const denied = (err: unknown) => err instanceof ApiError && [401, 403, 404].includes(err.status);

type MenuResults = { query: string; items: MenuItem[]; failed?: boolean };

function MerchantResults({ anchor, location, locating, restaurant, onClose }: {
  restaurant: boolean;
  anchor: Anchor;
  location: LocationOption | null;
  locating: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<Products>();
  const [crm, setCrm] = useState<CrmState>();
  const [crmSetup, setCrmSetup] = useState(false);
  const [loading, setLoading] = useState(Boolean(location));
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [menu, setMenu] = useState<MenuResults>();
  const q = query.trim().toLowerCase();
  const locationId = location?.id;
  const businessId = location?.businessId;

  // Read a fresh authorized snapshot each time search opens. CrmProvider auto-saves, so it is
  // never mounted here, and a denied request never falls back to browser storage.
  useEffect(() => {
    if (!locationId || !businessId) return;
    let current = true;
    setLoading(true);
    setError('');
    setProducts(undefined);
    setCrm(undefined);
    setCrmSetup(false);
    void (async () => {
      let failure = 'Some results couldn’t load.';
      try {
        const billing = await loadLocationBilling<{ products: Products }>(locationId, attempt ? 0 : 60_000);
        if (!current) return;
        setProducts(billing.products);
        // Same rule as CrmSubscriptionGate.
        if (billing.products.quickCrm?.unlocked) {
          failure = 'CRM results couldn’t load.';
          const state = await fetchCrmState(businessId);
          if (!current) return;
          if (state.profile?.onboardedAt) setCrm(state);
          else setCrmSetup(true);
        }
      } catch (err) {
        if (current && !denied(err)) setError(failure);
      } finally {
        if (current) setLoading(false);
      }
    })();
    return () => { current = false; };
  }, [businessId, locationId, attempt]);

  // Members can browse their catalogue without an active plan, as in QuickPick itself.
  useEffect(() => {
    if (!q || !locationId) return;
    let current = true;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ page: '1', limit: String(GROUP_LIMIT), q });
      api<{ items: MenuItem[] }>(`/api/locations/${locationId}/quickmenu/items?${params}`)
        .then(({ items }) => { if (current) setMenu({ query: q, items }); })
        .catch((err) => { if (current) setMenu({ query: q, items: [], failed: !denied(err) }); });
    }, 400);
    return () => { current = false; window.clearTimeout(timer); };
  }, [q, locationId, attempt]);

  const menuResults = q && menu?.query === q ? menu : undefined;
  const pending = locating || loading || Boolean(q && locationId && !menuResults);

  const options = useMemo(() => {
    const rows: Option[] = [];
    const terms = q.split(/\s+/).filter(Boolean);
    const matches = (...parts: (string | number | null | undefined)[]) => {
      const text = parts.filter((part) => part != null).join(' ').toLowerCase();
      return terms.every((term) => text.includes(term));
    };
    const link = (group: string, { title, to, icon: Icon }: Destination, subtitle?: string, id = to) => {
      rows.push({ group, title, subtitle, id, icon: <Icon size={16} className="shrink-0 text-muted" aria-hidden />, onSelect: () => navigate(to) });
    };
    const limit = q ? GROUP_LIMIT : 1;

    if (crm) {
      const customers = new Map(crm.customers.map((c) => [c.id, c]));
      for (const c of crm.customers.filter((c) => matches(c.name, c.company, c.mobile, c.email)).slice(0, limit)) {
        rows.push({
          id: `customer-${c.id}`, group: 'Customers', title: c.name, subtitle: c.company || c.mobile || c.email,
          icon: <span aria-hidden className="grid size-[30px] shrink-0 place-items-center rounded-full bg-blue-50 text-[11px] font-semibold text-brand-dark">{initialsFromName(c.name)}</span>,
          onSelect: () => navigate(customerPath(c.id)),
        });
      }

      const docs = crm.quotations.filter((doc) =>
        matches(doc.number, customers.get(doc.customerId)?.name, doc.total, formatInr(doc.total)));
      const isOpen = (status: string) => status === 'draft' || status === 'sent';
      const quotes = docs.filter((doc) => doc.documentType === 'quotation' && (q || isOpen(doc.status)));
      for (const doc of quotes.slice(0, limit)) {
        const customer = customers.get(doc.customerId);
        link('Quotations', { title: doc.number || 'Quotation', to: docPath(doc), icon: FileText },
          join(customer?.name, formatInr(doc.total)), `doc-${doc.id}`);
      }

      if (q) {
        const sales = crm.sales.filter((s) => matches(s.title, customers.get(s.customerId)?.name, s.amount, formatInr(s.amount)));
        for (const sale of sales.slice(0, limit)) {
          const customer = customers.get(sale.customerId);
          link('Sales', { title: sale.title || 'Sale', to: customer ? customerPath(customer.id) : crmPath('sales'), icon: IndianRupee },
            join(customer?.name, formatInr(sale.amount)), `sale-${sale.id}`);
        }
        for (const doc of docs.filter((d) => d.documentType === 'invoice').slice(0, limit)) {
          link('Invoices', { title: doc.number || 'Invoice', to: docPath(doc), icon: Receipt },
            join(customers.get(doc.customerId)?.name, formatInr(doc.total)), `doc-${doc.id}`);
        }
      }
    }

    for (const item of menuResults?.items ?? []) {
      const price = formatMenuItemPrice(item);
      link('Menu items', { title: item.name, to: `${CATALOGUE}&q=${encodeURIComponent(item.name)}`, icon: ShoppingBag },
        join(price !== '—' && price, !item.isAvailable && 'Unavailable') || undefined, `item-${item.id}`);
    }

    const billingReady = !loading;
    const reviewLive = live(products?.quickReview);
    const menuLive = isMerchantProductLive(products, 'quickMenu') && billingReady;
    if (q) {
      const pages = [
        ...PAGES.filter((page) => isMerchantPathVisible(page.to, products, billingReady)),
        ...(locationId && menuLive ? [{ title: 'Menu items', to: CATALOGUE, icon: ShoppingBag, keywords: 'quickpick catalogue' }] : []),
        ...(reviewLive ? REVIEW_PAGES : []),
        ...(crm ? CRM_PAGES : []),
        ...(restaurant && menuLive ? RESTAURANT_PAGES : []),
      ];
      const found = pages.filter((page) => matches(page.title, page.keywords));
      found.sort((a, b) => Number(b.title.toLowerCase().startsWith(q)) - Number(a.title.toLowerCase().startsWith(q)));
      for (const page of found.slice(0, 6)) link('Pages', page);
    }

    const actions: (Destination & { always?: boolean })[] = [];
    if (crm) actions.push({ title: 'New quotation', to: crmPath('quotations/new'), icon: Plus, keywords: 'create add quote', always: true });
    if (crmSetup) actions.push({ title: 'Set up CRM', to: crmPath('onboarding'), icon: Users, always: true });
    if (reviewLive) actions.push({ title: 'Share review link', to: '/app/quickreview', icon: Share2, keywords: 'qr copy', always: true });
    if (isMerchantProductLive(products, 'quickScan') && billingReady) actions.push({ title: 'Scan card', to: '/app/quickscan', icon: ScanLine, keywords: 'business visiting' });
    if (isMerchantProductLive(products, 'quickDesign') && billingReady) actions.push({ title: 'Make poster', to: '/app/quickdesign', icon: Palette, keywords: 'create design' });
    if (crm) {
      actions.push(
        { title: 'Add customer', to: crmPath('customers/new'), icon: UserPlus, keywords: 'new create' },
        { title: 'Add sale', to: crmPath('sales/new'), icon: Plus, keywords: 'new create deal' },
        { title: 'Add follow-up', to: crmPath('follow-ups/new'), icon: CalendarClock, keywords: 'new create follow up' },
        { title: 'Record payment', to: crmPath('payments/new'), icon: IndianRupee, keywords: 'new add' },
      );
    }
    for (const action of actions) {
      if (q ? matches(action.title, action.keywords) : action.always) link('Actions', action);
    }

    if (q && crm && searchCrm(crm, q).length) {
      link('Search', { title: `See all CRM results for “${query.trim()}”`, to: `${crmPath('search')}?q=${encodeURIComponent(query.trim())}`, icon: Search });
    }

    if (!q && !rows.length && !pending) {
      const shortcuts = locationId ? ['/app/quickcommerce', crmPath(), '/app/subscription', '/app/settings'] : ['/app/businesses', '/app/settings'];
      for (const to of shortcuts) {
        const page = PAGES.find((p) => p.to === to);
        if (page && isMerchantPathVisible(page.to, products, billingReady)) link('Pages', page);
      }
    }
    return rows;
  }, [crm, crmSetup, loading, locationId, menuResults, navigate, pending, products, q, query, restaurant]);

  const failure = join(error, menuResults?.failed && 'Menu items couldn’t load.');
  const status = pending
    ? (q ? 'Searching…' : 'Loading…')
    : failure ? (options.length ? failure : `No matches found. ${failure}`) : '';

  return (
    <SearchPicker
      anchor={anchor}
      options={options}
      query={query}
      onQuery={setQuery}
      onClose={onClose}
      status={status}
      onRetry={!pending && failure ? () => { setMenu(undefined); setAttempt((n) => n + 1); } : undefined}
    />
  );
}

export function MerchantSearch({ restaurant = false }: { restaurant?: boolean }) {
  const { selected, loading, loadFailed } = useLocationContext();
  const { user } = useAuth();
  const route = useLocation();
  const trigger = useRef<HTMLButtonElement>(null);
  // Remembering where search was opened closes it on navigation without an extra effect.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt === route.key;
  if (openedAt !== null && !open) setOpenedAt(null);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key?.toLowerCase() !== 'k' || event.altKey || event.shiftKey || event.isComposing) return;
      // Only one visible instance answers the shortcut.
      if (event.defaultPrevented || !trigger.current?.getClientRects().length) return;
      if (!open && document.querySelector('dialog[open], [aria-modal="true"]')) return;
      event.preventDefault();
      if (!event.repeat) setOpenedAt(open ? null : route.key);
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [open, route.key]);

  const scoped = user?.emailVerified && !loadFailed ? selected : null;

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label="Search"
        aria-keyshortcuts="Meta+K Control+K"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpenedAt(route.key)}
        className="flex size-11 shrink-0 items-center justify-center gap-2.5 rounded-lg text-body hover:bg-paper md:mr-3 md:h-9 md:w-auto md:min-w-0 md:max-w-[420px] md:flex-[0_1_420px] md:justify-start md:border md:border-line md:bg-paper md:pr-2.5 md:pl-3 md:text-sm md:text-muted md:hover:border-[var(--color-control-border)] md:aria-expanded:opacity-0"
      >
        <Search aria-hidden className="size-5 shrink-0 md:size-4" />
        <span className="hidden min-w-0 flex-1 truncate text-left md:block">{placeholder}</span>
        <kbd aria-hidden className="hidden shrink-0 rounded border border-line bg-white px-1.5 font-sans text-xs leading-5 md:block">
          {/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>
      {open && (
        <MerchantResults
          key={`${user?.id}:${scoped?.businessId}:${scoped?.id}`}
          anchor={trigger}
          location={scoped}
          restaurant={restaurant}
          locating={loading && !selected}
          onClose={() => setOpenedAt(null)}
        />
      )}
    </>
  );
}
