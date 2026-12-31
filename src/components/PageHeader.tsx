import type { ReactNode } from 'react';
import {
  ArrowLeft, Building2, CreditCard, IdCard, MapPin, Palette, QrCode, Repeat,
  ScanLine, Settings, ShoppingBag, Star, Store, Users, type LucideIcon,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { CRM_BASE } from '../lib/crm/paths';
import { MobileHeader, useIsMobile } from './ui/Layout';
import { StatusPill, type StatusPillVariant } from './ui/StatusPill';

type PageHeaderProps = {
  /** Custom back link or trail. Plain category strings are accepted but no longer shown. */
  breadcrumb?: ReactNode;
  /** Defaults to the current section's navigation icon. */
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  status?: { variant: StatusPillVariant; label?: string };
  actions?: ReactNode;
  /** Phone header. Passing any of these opts into the edge-to-edge bar; description and actions are then hidden on phones. */
  mobileTitle?: ReactNode;
  mobileSubtitle?: ReactNode;
  /** Ghost IconButtons shown in the phone header. */
  mobileActions?: ReactNode;
  /** Route for the phone back arrow, or false to hide it. */
  back?: string | false;
  onBack?: () => void;
};

const sectionIcons: [string, LucideIcon][] = [
  ['/app/quickreview', Star],
  ['/app/quickconnect', IdCard],
  ['/app/quickdesign', Palette],
  ['/app/quickcommerce/revisit', Repeat],
  ['/app/quickcommerce', ShoppingBag],
  [CRM_BASE, Users],
  ['/app/quickscan', ScanLine],
  ['/app/qr', QrCode],
  ['/app/marketplace', Store],
  ['/app/plugin-store', Store],
  ['/app/my-plugins', Store],
  ['/app/subscription', CreditCard],
  ['/app/settings', Settings],
  ['/app/businesses', Building2],
  ['/app/locations', MapPin],
];

const within = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

// Sections with their own bottom tab need no back arrow on phones.
const tabRoots = ['/app/quickreview', '/app/quickcommerce', CRM_BASE];

export function PageHeader({ breadcrumb, icon, title, description, status, actions, mobileTitle, mobileSubtitle, mobileActions, back, onBack }: PageHeaderProps) {
  const { pathname } = useLocation();
  const mobile = useIsMobile();
  const path = pathname.replace(/\/+$/, '');
  const SectionIcon = sectionIcons.find(([base]) => within(path, base))?.[1];
  const glyph = icon ?? (SectionIcon && <SectionIcon />);
  const customCrumb = typeof breadcrumb === 'string' ? null : breadcrumb;
  const showBack = !customCrumb && path.startsWith('/app/') && (!tabRoots.some((root) => within(path, root)) || within(path, '/app/quickcommerce/revisit'));
  const pill = status ? <StatusPill variant={status.variant} label={status.label} /> : null;
  if (mobile && (mobileTitle || mobileSubtitle || mobileActions || back !== undefined || onBack)) {
    return <MobileHeader title={mobileTitle ?? title} subtitle={mobileSubtitle} onBack={onBack}
      back={onBack || back === false ? undefined : back ?? (showBack ? '/app/more' : undefined)}
      actions={<>{pill && <span className="mr-2">{pill}</span>}{mobileActions}</>} />;
  }

  return (
    <header className="flex min-w-0 flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:gap-x-6">
      <div className="min-w-0 md:flex md:flex-[1_1_380px] md:items-center md:gap-3">
        {glyph ? (
          <span aria-hidden className="hidden size-12 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-brand-dark md:flex print:hidden [&>svg]:size-6">
            {glyph}
          </span>
        ) : null}
        <div className="min-w-0 [overflow-wrap:anywhere]">
          {customCrumb ? <div className="text-sm max-md:[&_a]:inline-flex max-md:[&_a]:min-h-11 max-md:[&_a]:items-center md:mb-1">{customCrumb}</div> : null}
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 max-md:min-h-11">
            {showBack && (
              <Link
                to="/app/more"
                aria-label="Back to More"
                className="-mr-1.5 -ml-3 grid size-11 shrink-0 place-items-center rounded-lg text-body hover:bg-paper md:hidden print:hidden"
              >
                <ArrowLeft size={20} aria-hidden />
              </Link>
            )}
            <h1 className="min-w-0 text-[17px]/[22px] font-semibold tracking-[-0.01em] text-ink md:text-2xl/8 md:tracking-[-0.02em]">
              {title}
            </h1>
            {status ? <StatusPill variant={status.variant} label={status.label} /> : null}
          </div>
          {description ? <p className="mt-1 max-w-2xl text-sm text-muted md:mt-0">{description}</p> : null}
        </div>
      </div>
      {actions ? (
        <div className="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 md:ml-auto md:w-auto md:justify-end max-md:[&>button]:grow">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
