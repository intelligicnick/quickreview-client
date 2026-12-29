import {
  CreditCard,
  LayoutDashboard,
  Menu,
  QrCode,
  Settings,
  ShoppingBag,
  Star,
  IdCard,
  Palette,
  ScanLine,
  Users,
  X,
  Search,
  Bell,
} from 'lucide-react';
import { CRM_BASE } from '../lib/crm/paths';
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { BrandMark } from './BrandMark';
import { ImpersonationBanner } from './ImpersonationBanner';
import { LocationSwitcher } from './LocationSwitcher';
import { AppAccountMenu } from './AppAccountMenu';
import { useLocationContext } from '../lib/location-context';
import { useLocationBillingSummary } from '../hooks/useLocationBillingSummary';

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
    title: 'Get customers',
    items: [
      { to: '/app/quickreview', label: 'QuickReview', icon: Star, matchPrefix: '/app/quickreview' },
      { to: '/app/quickconnect', label: 'QuickConnect', icon: IdCard },
      { to: '/app/quickdesign', label: 'QuickDesign', icon: Palette },
    ],
  },
  {
    title: 'Sell & follow up',
    items: [
      { to: '/app/quickcommerce', label: 'QuickCommerce', icon: ShoppingBag, matchPrefix: '/app/quickcommerce' },
      { to: CRM_BASE, label: 'CRM', icon: Users, matchPrefix: CRM_BASE },
      { to: '/app/quickscan', label: 'QuickScan', icon: ScanLine },
    ],
  },
  {
    title: 'This location',
    items: [
      { to: '/app/qr', label: 'QR codes & standees', icon: QrCode },
      { to: '/app/marketplace', label: 'Marketplace', icon: ShoppingBag, matchPrefix: '/app/marketplace' },
      { to: '/app/subscription', label: 'Plans & billing', icon: CreditCard },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

function navActive(pathname: string, item: NavItem, isActive: boolean) {
  return (
    isActive ||
    (item.matchPrefix != null && pathname.startsWith(item.matchPrefix)) ||
    (item.to === '/app/marketplace' &&
      (pathname.startsWith('/app/marketplace') ||
        pathname === '/app/plugin-store' ||
        pathname === '/app/my-plugins')) ||
    (item.to === '/app/quickcommerce' && pathname.startsWith('/app/quickmenu'))
  );
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { selected, loadFailed, refresh } = useLocationContext();
  const { expiredCount, expiredLabel } = useLocationBillingSummary(selected?.id ?? null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [inboxCount, setInboxCount] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const [searchDraft, setSearchDraft] = useState('');

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!selected?.id) {
      setInboxCount(0);
      return;
    }
    let cancelled = false;
    void api<unknown[]>(`/api/locations/${selected.id}/inbox`)
      .then((rows) => {
        if (!cancelled) setInboxCount(rows.length);
      })
      .catch(() => {
        if (!cancelled) setInboxCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.id]);

  useEffect(() => {
    if (!menuOpen) return;
    closeButton.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      menuButton.current?.focus();
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    function onChange() {
      if (media.matches) setMenuOpen(false);
    }
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const navGroups = useMemo(() => {
    const base = NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.map((item) =>
        item.to === '/app/quickreview' && inboxCount > 0
          ? { ...item, badge: `${inboxCount === 50 ? "50+" : inboxCount} messages` }
          : item,
      ),
    }));
    return base;
  }, [inboxCount]);

  return (
    <div className="flex min-h-dvh flex-col bg-ground lg:flex-row">
      <header inert={menuOpen} className="sticky top-0 z-30 w-full shrink-0 border-b border-line bg-white lg:hidden">
        <div className="flex items-center justify-between gap-1 px-4 py-2 sm:px-6">
          <Link to="/app" className="mr-auto min-w-0"><BrandMark /></Link>
          <button
            type="button"
            ref={searchButton}
            aria-label={searchOpen ? 'Close search' : 'Open search'}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen(open => !open)}
            className="grid size-11 shrink-0 place-items-center rounded-xl text-body hover:bg-paper"
          >
            {searchOpen ? <X size={20} /> : <Search size={20} />}
          </button>
          <AppAccountMenu compact />
          <button
            ref={menuButton}
            type="button"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-ink hover:bg-line-soft"
          >
            <Menu className="h-[18px] w-[18px] stroke-[1.8]" />
          </button>
        </div>
        {(selected || searchOpen) && (
          <div className="px-4 pb-3 sm:px-6">
            {searchOpen ? (
              <label className="relative block">
                <span className="sr-only">Search CRM</span>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden
                />
                <input
                  autoFocus
                  type="search"
                  placeholder="Search customers, quotes, sales"
                  value={searchDraft}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setSearchOpen(false);
                      searchButton.current?.focus();
                      return;
                    }
                    if (event.key !== 'Enter') return;
                    const q = searchDraft.trim();
                    if (!q) return;
                    navigate(`${CRM_BASE}/search?q=${encodeURIComponent(q)}`);
                    setSearchDraft('');
                    setMenuOpen(false);
                  }}
                  className="w-full min-h-11 rounded-[10px] border border-[#CBD5E1] bg-white py-2 pl-9 pr-3 text-base text-ink"
                />
              </label>
            ) : <LocationSwitcher variant="compact" />}
          </div>
        )}
      </header>

      {menuOpen ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <aside
        className={
          menuOpen
            ? 'fixed inset-y-0 left-0 z-50 flex w-[min(248px,88vw)] flex-col border-r border-line bg-white shadow-xl'
            : 'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-white lg:flex lg:w-[248px]'
        }
      >
        <div className="flex min-h-[73px] items-center justify-between px-4">
          <BrandMark />
          <button
            type="button"
            ref={closeButton}
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-muted hover:bg-line-soft hover:text-ink lg:hidden"
          >
            <X className="h-[18px] w-[18px] stroke-[1.8]" />
          </button>
        </div>
        <LocationSwitcher variant="sidebar" />
        <nav className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 pb-3" aria-label="App">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                {group.title}
              </p>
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
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium ${
                        active
                          ? 'bg-blue-50 font-semibold text-brand-dark'
                          : 'text-muted hover:bg-line-soft hover:text-ink'
                      }`}
                    >
                      <item.icon className="h-[18px] w-[18px] shrink-0 stroke-[1.8]" />
                      <span className="min-w-0 flex-1 leading-5">{item.label}</span>
                      {item.badge ? (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        {expiredCount > 0 && expiredLabel ? (
          <div className="mx-3 mb-3 rounded-[10px] border border-amber-line bg-amber-50 p-3 text-xs text-amber-800">
            <p className="font-semibold">Plan expired {expiredLabel}</p>
            <p className="mt-1">Renew to keep your QR codes and review page live.</p>
            <Link to="/app/subscription" className="mt-2 inline-block font-semibold text-amber-800 underline">
              Renew plan →
            </Link>
          </div>
        ) : null}
      </aside>

      <div inert={menuOpen} className="flex min-w-0 flex-1 flex-col">
        <ImpersonationBanner />
        <header className="hidden border-b border-line bg-white px-8 py-3.5 lg:block">
          <div className="mx-auto flex max-w-[1200px] items-center gap-4">
            <label className="relative min-w-0 max-w-md flex-1">
              <span className="sr-only">Search</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted stroke-[1.8]"
                aria-hidden
              />
              <input
                type="search"
                placeholder="Search customers, quotes, sales"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  const q = searchDraft.trim();
                  if (!q) return;
                  navigate(`${CRM_BASE}/search?q=${encodeURIComponent(q)}`);
                  setSearchDraft('');
                }}
                className="w-full min-h-11 rounded-[10px] border border-[#CBD5E1] bg-white py-2 pl-10 pr-3 text-sm text-ink"
              />
            </label>
            <div className="ml-auto flex shrink-0 items-center gap-4">
              <Link
                to="/app/quickreview?tab=inbox"
                aria-label="Review inbox"
                className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-ink hover:bg-line-soft"
              >
                <Bell className="h-[18px] w-[18px] stroke-[1.8]" aria-hidden />
                {inboxCount > 0 ? (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-700" aria-hidden />
                ) : null}
              </Link>
              <AppAccountMenu />
            </div>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="min-w-0 px-4 pt-5 pb-10 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 lg:pb-14">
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
    </div>
  );
}
