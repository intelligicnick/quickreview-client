import {
  CreditCard,
  LayoutDashboard,
  Menu,
  QrCode,
  Settings,
  ShoppingBag,
  Store,
  Star,
  IdCard,
  Palette,
  ScanLine,
  UtensilsCrossed,
  Users,
  House, PanelLeftClose, PanelLeftOpen, Repeat, ChevronRight,
  Bell,
} from 'lucide-react';
import { CRM_BASE } from '../lib/crm/paths';
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { useRestaurantSuite } from '../hooks/useRestaurantSuite';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import { INBOX_READ_EVENT, loadReadMessages } from '../lib/inbox-read';
import { loadDesignsLeft } from '../lib/location-workspace';
import { BrandIcon } from './BrandIcon';
import { BrandMark } from './BrandMark';
import { ImpersonationBanner } from './ImpersonationBanner';
import { LocationSwitcher } from './LocationSwitcher';
import { AppAccountMenu } from './AppAccountMenu';
import { MerchantSearch } from './MerchantSearch';
import { useAuth } from '../lib/auth';
import { initialsFromName } from '../lib/initials';
import { useLocationContext } from '../lib/location-context';
import { useLocationBillingSummary } from '../hooks/useLocationBillingSummary';
import {
  filterMerchantNavItems,
  isMerchantPathVisible,
  isMerchantProductLive,
} from '../lib/merchant-product-visibility';

type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
  matchPrefix?: string;
  badge?: string;
};

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Home',
    items: [{ to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    title: 'Grow your business',
    items: [
      { to: '/app/quickreview', label: 'QuickReview', icon: Star, matchPrefix: '/app/quickreview' },
      { to: '/app/quickconnect', label: 'QuickConnect', icon: IdCard },
      { to: '/app/quickdesign', label: 'QuickDesign', icon: Palette },
    ],
  },
  {
    title: 'Sales and customers',
    items: [
      { to: '/app/quickcommerce', label: 'QuickPick', icon: ShoppingBag, matchPrefix: '/app/quickcommerce' },
      { to: CRM_BASE, label: 'CRM', icon: Users, matchPrefix: CRM_BASE },
      { to: '/app/quickscan', label: 'QuickScan', icon: ScanLine },
    ],
  },
  {
    title: 'Business tools',
    items: [
      { to: '/app/qr', label: 'QR codes & standees', icon: QrCode },
      { to: '/app/marketplace', label: 'Marketplace', icon: Store, matchPrefix: '/app/marketplace' },
    ],
  },
  {
    title: 'Management',
    items: [
      { to: '/app/subscription', label: 'Plans & billing', icon: CreditCard },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const mobileTabs = [
  { to: '/app', label: 'Home', icon: House },
  { to: '/app/quickreview', label: 'Reviews', icon: Star },
  { to: '/app/quickcommerce', label: 'Catalogue', icon: ShoppingBag },
  { to: CRM_BASE, label: 'CRM', icon: Users },
  { to: '/app/more', label: 'More', icon: Menu },
];

export function MorePage() {
  const { user } = useAuth();
  const { selected } = useLocationContext();
  const { products, billingReady } = useLocationBillingSummary(selected?.id ?? null);
  const { active } = useRestaurantSuite(selected?.id ?? null);
  const [designs, setDesigns] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setDesigns(null);
    if (selected?.id) void loadDesignsLeft(selected.id).then((text) => { if (!cancelled) setDesigns(text); });
    return () => { cancelled = true; };
  }, [selected?.id]);
  const moreProducts = filterMerchantNavItems(
    [
      NAV_GROUPS[1]!.items[1]!,
      NAV_GROUPS[1]!.items[2]!,
      NAV_GROUPS[2]!.items[2]!,
    ],
    products,
    billingReady,
  );
  const revisit =
    isMerchantProductLive(products, 'quickMenu') && billingReady
      ? [{ to: '/app/quickcommerce/revisit', label: 'Quick Revisit', icon: Repeat } as NavItem]
      : [];
  const tools = filterMerchantNavItems(NAV_GROUPS[3]!.items, products, billingReady);
  const management = NAV_GROUPS[4]!.items;
  const groups: NavItem[][] = [
    ...(moreProducts.length ? [moreProducts] : []),
    ...(revisit.length || tools.length ? [[...revisit, ...tools]] : []),
    ...(active && isMerchantProductLive(products, 'quickMenu') && billingReady ? [restaurantLinks] : []),
    management,
  ].filter((group) => group.length > 0);
  const hints: Record<string, string> = {
    QuickConnect: 'Business card', QuickDesign: designs ?? 'Make a poster', QuickScan: 'Scan cards, save to CRM',
    'Quick Revisit': 'Visit rewards for returning guests',
  };
  const row = 'flex min-h-15 items-center gap-3 px-4 py-3 hover:bg-paper focus-visible:-outline-offset-2';
  const hint = 'block text-[13px] leading-[19px] font-normal text-muted';
  return (
    <div className="mx-auto w-full max-w-xl space-y-3">
      <h1 className="hidden text-2xl font-semibold md:block">More</h1>
      {groups.map((group) => (
        <div key={group[0]!.to} className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {group.map(({ to, label, icon: Icon }) => (
            <Link to={to} key={to} className={row}>
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-paper text-body"><Icon className="size-[18px]" /></span>
              <span className="min-w-0 flex-1 font-semibold">{label.replace('&', 'and')}{hints[label] && <span className={hint}>{hints[label]}</span>}</span>
              <ChevronRight size={18} className="text-muted" aria-hidden />
            </Link>
          ))}
        </div>
      ))}
      {user && <Link to="/app/settings?tab=account" className={`${row} rounded-xl border border-line bg-white px-5 py-3.5`}>
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-50 text-sm font-semibold text-brand-dark">{initialsFromName(user.name || user.email)}</span>
        <span className="min-w-0 flex-1 truncate font-semibold">{user.name || user.email}<span className={hint}>Profile and sign out</span></span>
        <ChevronRight size={18} className="text-muted" aria-hidden />
      </Link>}
    </div>
  );
}

const restaurantLinks: NavItem[] = [
  { to: '/app/quickcommerce/restaurant/live', label: 'Live tables', icon: UtensilsCrossed },
  { to: '/app/quickcommerce/restaurant/settings', label: 'Restaurant settings', icon: UtensilsCrossed },
];

function navActive(pathname: string, item: NavItem, isActive: boolean) {
  if (pathname.startsWith('/app/quickcommerce/restaurant')) {
    return item.to === (pathname.endsWith('/settings')
      ? '/app/quickcommerce/restaurant/settings'
      : '/app/quickcommerce/restaurant/live');
  }
  return (
    isActive ||
    (item.matchPrefix != null && pathname.startsWith(item.matchPrefix)) ||
    (item.to === '/app/marketplace' &&
      (pathname.startsWith('/app/marketplace') ||
        pathname === '/app/plugin-store' ||
        pathname === '/app/my-plugins')) ||
    (item.to === '/app/quickcommerce' &&
      pathname.startsWith('/app/quickmenu'))
  );
}

export function AppShell() {
  const location = useLocation();
  const { selected, loadFailed, refresh } = useLocationContext();
  const { expiredCount, expiredLabel, products, billingReady } = useLocationBillingSummary(selected?.id ?? null);
  const { active: restaurantSuiteActive } = useRestaurantSuite(selected?.id ?? null);
  const [compact, setCompact] = useState(false);
  const [inboxCount, setInboxCount] = useState(0);
  const home = location.pathname === '/app' || location.pathname === '/app/';
  const more = location.pathname === '/app/more';
  const visibleMobileTabs = useMemo(
    () => mobileTabs.filter((tab) => tab.to === '/app' || tab.to === '/app/more' || isMerchantPathVisible(tab.to, products, billingReady)),
    [products, billingReady],
  );
  const activeTab = home ? '/app' : visibleMobileTabs.slice(1, -1).find(({ to }) =>
    location.pathname === to || (to === CRM_BASE && location.pathname.startsWith(`${to}/`)))?.to ?? '/app/more';

  const reviewLive = billingReady && isMerchantProductLive(products, 'quickReview');

  useEffect(() => {
    if (!selected?.id || !reviewLive) {
      setInboxCount(0);
      return;
    }
    let cancelled = false;
    let rows: { id: string }[] = [];
    const count = () => {
      const read = loadReadMessages(selected.id);
      setInboxCount(rows.filter((row) => !read.includes(row.id)).length);
    };
    window.addEventListener(INBOX_READ_EVENT, count);
    void api<{ id: string }[]>(`/api/locations/${selected.id}/inbox`)
      .then((loaded) => {
        if (cancelled) return;
        rows = loaded;
        count();
      })
      .catch(() => {
        if (!cancelled) setInboxCount(0);
      });
    return () => {
      cancelled = true;
      window.removeEventListener(INBOX_READ_EVENT, count);
    };
  }, [selected?.id, reviewLive]);

  const messageCount = inboxCount === 50 ? '50+' : String(inboxCount);
  const navGroups = useMemo(() => {
    const base = NAV_GROUPS.map((group) => ({
      ...group,
      items: filterMerchantNavItems(
        group.items.map((item) =>
          item.to === '/app/quickreview' && inboxCount > 0
            ? { ...item, badge: messageCount }
            : item,
        ),
        products,
        billingReady,
      ),
    })).filter((group) => group.items.length > 0);
    if (!restaurantSuiteActive || !isMerchantProductLive(products, 'quickMenu') || !billingReady) return base;
    const restaurantGroup = { title: 'Restaurant', items: restaurantLinks };
    const idx = base.findIndex((g) => g.title === 'Sales and customers');
    if (idx < 0) return [...base, restaurantGroup];
    return [...base.slice(0, idx + 1), restaurantGroup, ...base.slice(idx + 1)];
  }, [inboxCount, messageCount, restaurantSuiteActive, products, billingReady]);

  const inboxLink = reviewLive ? (
    <Link
      to="/app/quickreview?tab=inbox"
      aria-label={inboxCount ? `Review inbox, ${messageCount} unread ${inboxCount === 1 ? 'message' : 'messages'}` : 'Review inbox'}
      className="relative grid size-11 shrink-0 place-items-center rounded-lg text-body hover:bg-paper md:size-9"
    >
      <Bell size={20} className="md:size-4" aria-hidden />
      {inboxCount > 0 && <span className="absolute top-2.5 right-2.5 size-2.5 rounded-full border-2 border-white bg-(--color-error) md:top-1.5 md:right-1.5" />}
    </Link>
  ) : null;

  return (
    <div className="merchant-shell min-h-dvh bg-ground md:grid md:grid-cols-[auto_minmax(0,1fr)] md:content-start">
      <ImpersonationBanner />
      <aside data-compact={compact} className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-white md:flex">
        <div className={`flex items-center justify-between py-3 ${compact ? 'flex-col gap-1' : 'pr-3 pl-5'}`}>
          <Link to="/app" aria-label="QuickReview dashboard">
            {compact ? <BrandIcon className="size-8" /> : <BrandMark className="-my-1 h-10! max-w-32!" />}
          </Link>
          <button type="button" aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!compact}
            onClick={() => setCompact(!compact)} className="grid size-8 place-items-center rounded-lg text-body hover:bg-paper">
            {compact ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        </div>
        <LocationSwitcher variant={compact ? 'collapsed' : 'sidebar'} />
        <nav className="merchant-nav flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 pt-1 pb-5" aria-label="App">
          {navGroups.map((group) => (
            <div key={group.title}>
              {!compact && group.title !== 'Home' && (
                <p className="px-2.5 pb-1.5 text-xs font-medium text-muted">{group.title}</p>
              )}
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const routeMatch = item.end
                    ? location.pathname === item.to || location.pathname === `${item.to}/`
                    : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                  const active = navActive(location.pathname, item, routeMatch);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      title={compact ? item.label : undefined}
                      aria-label={compact ? item.label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-8.5 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors ${compact ? 'justify-center' : ''} ${active ? 'bg-blue-50 font-semibold text-brand-dark' : 'font-medium text-body'}`}
                    >
                      <item.icon className={`size-[17px] shrink-0 ${active ? 'text-brand' : 'text-muted'}`} />
                      {!compact && <span className="min-w-0 flex-1 leading-5">{item.label}</span>}
                      {!compact && item.badge ? (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-brand-dark">
                          {item.badge}<span className="sr-only">{inboxCount === 1 ? ' unread message' : ' unread messages'}</span>
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        {!compact && expiredCount > 0 && expiredLabel ? (
          <div className="mx-3 mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            <p className="font-semibold">Plan expired {expiredLabel}</p>
            <p className="mt-1">Renew to keep your QR codes and review page live.</p>
            <Link to="/app/subscription" className="mt-2 inline-block font-semibold text-amber-800 underline">
              Renew plan
            </Link>
          </div>
        ) : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className={`${home || more ? 'flex' : 'hidden md:flex'} min-h-14 items-center gap-1 border-b border-line bg-white pr-2 pl-4 md:gap-3 md:px-6 lg:px-8`}>
          {home && <BrandMark className="mr-auto h-10! max-w-32! md:hidden" />}
          {more && <h1 className="mr-auto text-[17px] font-semibold md:hidden">More</h1>}
          <div className={more ? 'contents max-md:hidden' : 'contents'}><MerchantSearch restaurant={restaurantSuiteActive} /></div>
          <div className="flex shrink-0 items-center md:ml-auto md:gap-3">
            {inboxLink}
            <div className="hidden md:block"><AppAccountMenu /></div>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="min-w-0 px-4 pt-4 pb-10 md:px-6 md:pt-7 lg:px-8">
          {loadFailed && (
            <div role="alert" className="mx-auto mb-4 flex max-w-[1200px] flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-900">
              Couldn’t refresh locations. Check your connection.
              <button type="button" className="min-h-11 font-semibold underline" onClick={() => void refresh()}>Try again</button>
            </div>
          )}
          <div className="mx-auto flex max-w-[1200px] flex-col gap-6">
            <Outlet />
          </div>
        </main>
      </div>
      <nav className="merchant-tabs fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white md:hidden" aria-label="Main navigation">
        {visibleMobileTabs.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} aria-current={activeTab === to ? 'page' : undefined}
            className="flex h-13 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] leading-3.5 font-semibold text-muted">
            <Icon size={22} aria-hidden />{label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
