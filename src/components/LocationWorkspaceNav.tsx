import { CreditCard, IdCard, QrCode, Star, UtensilsCrossed } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/app/quickreview', label: 'Reviews', icon: Star },
  { to: '/app/quickcommerce', label: 'QuickPick', icon: UtensilsCrossed },
  { to: '/app/quickconnect', label: 'Connect', icon: IdCard },
  { to: '/app/qr', label: 'QR & standees', icon: QrCode },
  { to: '/app/subscription', label: 'Plans & billing', icon: CreditCard },
] as const;

const WORKSPACE_PREFIXES = [
  '/app/quickreview',
  '/app/quickcommerce',
  '/app/quickmenu',
  '/app/quickconnect',
  '/app/qr',
  '/app/marketplace',
  '/app/subscription',
];

export function isWorkspaceRoute(pathname: string) {
  return WORKSPACE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function LocationWorkspaceNav() {
  return (
    <nav
      className="mb-6 flex gap-2 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-line)] [scrollbar-width:none] md:gap-6"
      aria-label="Location workspace"
    >
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end
          className={({ isActive }) =>
            `inline-flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 px-2 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:-outline-offset-2 md:min-h-10 md:px-0.5 ${
              isActive ? 'border-brand text-brand' : 'border-transparent text-body hover:text-ink'
            }`
          }
        >
          <tab.icon size={16} aria-hidden />
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
