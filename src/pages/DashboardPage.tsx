import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  IndianRupee,
  Phone,
  PhoneCall,
  TrendingDown,
  ExternalLink,
  CheckCircle2,
  ChevronRight,
  Eye,
  FilePlus,
  IdCard,
  MessageCircle,
  MessageSquare,
  Palette,
  QrCode,
  ScanLine,
  Share2,
  Star,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { deriveProductPlanStatus, isProductAccessLive } from '../lib/product-access';
import { LocationSwitcher } from '../components/LocationSwitcher';
import { fetchCrmState, loadLocalFallback } from '../lib/crm/server-sync';
import { telHref, whatsAppHref } from '../lib/crm/whatsapp';
import { formatInr, formatRelativeDay, pendingAmount } from '../lib/crm/format';
import type { CrmState } from '../lib/crm/types';
import { GoogleImportPanel } from '../components/GoogleImportPanel';
import { ProgressBar } from '../components/ui/ProgressBar';
import { ProductStatusBadge } from '../components/ProductStatusBadge';
import { StatTile } from '../components/ui/StatTile';
import { loadDesignsLeft, loadWorkspaceSnapshot } from '../lib/location-workspace';
import { useAuth } from '../lib/auth';
import { useLocationContext } from '../lib/location-context';
import { CRM_BASE } from '../lib/crm/paths';

type AttentionItem = {
  id: string;
  title: string;
  detail: string;
  href: string;
  action: string;
  short?: { title: string; detail: string };
  icon?: typeof Star;
  tone?: 'amber' | 'neutral';
  mobile?: string;
};

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
const tones = { blue: 'bg-blue-50 text-brand-dark', amber: 'bg-amber-50 text-amber-800', neutral: 'bg-paper text-body' };
const sectionTitle = 'text-[15px]/[22px] font-semibold md:text-base/[23px]';
const caption = 'text-[13px]/[19px] text-muted';
const iconButton = 'grid size-9 place-items-center rounded-lg border border-(--color-control-border) text-body hover:bg-paper';

export function DashboardPage() {
  const { selected } = useLocationContext();
  return <LocationDashboard key={selected?.id} />;
}

function LocationDashboard() {
  const { user } = useAuth();
  const { selected, locations, loading, loadFailed, refresh } = useLocationContext();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [snapshot, setSnapshot] = useState<Awaited<ReturnType<typeof loadWorkspaceSnapshot>> | null>(null);
  const [crm, setCrm] = useState<CrmState>();
  const [crmFailed, setCrmFailed] = useState(false);
  const [designs, setDesigns] = useState<string | null>(null);

  useEffect(() => {
    setSnapshot(null);
    setFailed(false);
    if (!selected) {
      return;
    }
    let cancelled = false;
    void loadWorkspaceSnapshot(selected.id).then((data) => {
      if (cancelled) return;
      setSnapshot(data);
      setCrmFailed(false);
      if (data.billing?.quickDesign.unlocked) {
        void loadDesignsLeft(selected.id).then((text) => { if (!cancelled) setDesigns(text); });
      }
      if (data.billing?.quickCrm.unlocked) {
        // Mirrors CrmProvider: unmigrated local records still belong to this business.
        const local = loadLocalFallback(selected.businessId);
        void fetchCrmState(selected.businessId).then((state) => {
          const empty = !state.profile && !state.customers.length && !state.followUps.length && !state.catalog.length;
          if (!cancelled) setCrm(empty ? local : state);
        }).catch(() => {
          if (cancelled) return;
          if (local.profile || local.customers.length) setCrm(local);
          else setCrmFailed(true);
        });
      } else setCrm(undefined);
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [selected, attempt]);

  const review = snapshot?.review;
  const menu = snapshot?.menu;
  const connect = snapshot?.connect;
  const billing = snapshot?.billing;
  const reviewLive = Boolean(billing && isProductAccessLive(billing.quickReview));

  const attention = useMemo(() => {
    if (!selected || !billing) return [];
    const items: AttentionItem[] = [];
    const products: {
      key: string;
      name: string;
      access: { unlocked: boolean; status: string; endDate: string | null };
    }[] = [
      { key: 'review', name: 'QuickReview', access: billing.quickReview },
      { key: 'menu', name: 'QuickPick', access: billing.quickMenu },
      { key: 'crm', name: 'CRM', access: billing.quickCrm },
      { key: 'connect', name: 'QuickConnect', access: billing.quickConnect },
      { key: 'design', name: 'QuickDesign', access: billing.quickDesign },
      { key: 'scan', name: 'QuickScan', access: billing.quickScan },
    ];
    for (const p of products) {
      const plan = deriveProductPlanStatus({
        unlocked: p.access.unlocked,
        status: p.access.status,
        endDate: p.access.endDate,
      });
      if (plan === 'NONE') continue;
      if (plan === 'EXPIRED') {
        items.push({
          id: `exp-${p.key}`, tone: 'amber',
          title: `${p.name} plan expired`,
          detail: 'Renew to keep QR codes and public pages live.',
          href: '/app/subscription',
          action: 'Renew plan',
        });
      } else if (p.access.status === 'PENDING_PAYMENT') {
        items.push({
          id: `pay-${p.key}`, tone: 'amber',
          title: `${p.name} payment awaiting confirmation`,
          detail: 'Complete Razorpay or wait for UPI/cash approval.',
          href: '/app/subscription',
          action: 'View billing',
        });
      }
    }
    if (reviewLive && review && !review.googleReviewUrl) {
      items.push({
        id: 'google', tone: 'amber',
        title: 'Google review link missing',
        detail: 'Add your review link so guests can open Google.',
        href: `/app/businesses/${selected.businessId}`,
        action: 'Add link',
      });
    }
    if (crm) {
      const nameOf = (id: string) => crm.customers.find((c) => c.id === id);
      const next = crm.followUps.filter((f) => !f.completedAt && nameOf(f.customerId)).sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
      const customer = next && nameOf(next.customerId);
      if (next && customer) {
        const day = formatRelativeDay(next.dueAt).replace(/^(Today|Tomorrow|Yesterday)$/, (d) => d.toLowerCase());
        items.push({
          id: 'follow-up', title: `Follow up with ${customer.name}`, icon: PhoneCall,
          detail: [next.reason, `due ${day}`].filter(Boolean).join(' · '), mobile: customer.mobile,
          href: `${CRM_BASE}/customers/${customer.id}`, action: 'Open',
        });
      }
      const due = crm.sales.filter((s) => pendingAmount(s) > 0);
      if (due.length) {
        const title = `${formatInr(due.reduce((sum, s) => sum + pendingAmount(s), 0))} still to collect`;
        const detail = `${count(due.length, 'sale')} not fully paid`;
        const names = [...new Set(due.map((s) => nameOf(s.customerId)?.name).filter(Boolean))];
        const who = names.slice(0, 2).join(', ') + (names.length > 2 ? ` +${names.length - 2}` : '');
        items.push({
          id: 'due', title, detail: who ? `${detail} · ${who}` : detail, short: { title, detail },
          icon: IndianRupee, tone: 'amber', href: `${CRM_BASE}/sales?filter=pending`, action: 'View sales',
        });
      }
    }
    if (reviewLive && review) {
      const { pageViews, googleOpens, privateFeedback } = review.stats;
      const left = pageViews - googleOpens - privateFeedback;
      if (left > 0) {
        const share = `${left.toLocaleString('en-IN')} of ${count(pageViews, 'guest')}`;
        items.push({
          id: 'funnel', title: `${share} left without finishing`,
          detail: 'They opened your review page but didn’t post or message',
          short: { title: `${share} didn’t finish`, detail: 'See where they leave' },
          icon: TrendingDown, tone: 'neutral', href: '/app/quickreview?tab=stats', action: 'See funnel',
        });
      }
    }
    return items.slice(0, 3);
  }, [selected, billing, review, crm, reviewLive]);

  const setupSteps = useMemo(() => {
    if (!selected || !snapshot) return [];
    const hasGoogle = Boolean(review?.googleReviewUrl);
    const hasMenu = Boolean(menu?.menuUnlocked);
    const hasCard = Boolean(connect?.connectUnlocked);
    const hasQr =
      Boolean(review?.reviewUnlocked) || Boolean(menu?.menuUnlocked) || Boolean(connect?.connectUnlocked);
    const steps: { done: boolean; label: string; href: string }[] = [];
    if (billing && isProductAccessLive(billing.quickReview)) {
      steps.push({ done: hasGoogle, label: 'Connect Google review URL', href: `/app/businesses/${selected.businessId}` });
    }
    if (billing && isProductAccessLive(billing.quickMenu)) {
      steps.push({ done: hasMenu, label: 'Activate QuickPick', href: '/app/quickcommerce' });
    }
    if (billing && isProductAccessLive(billing.quickConnect)) {
      steps.push({ done: hasCard, label: 'Activate QuickConnect', href: '/app/quickconnect' });
    }
    if (hasQr || (billing && [billing.quickReview, billing.quickMenu, billing.quickConnect].some(isProductAccessLive))) {
      steps.push({ done: hasQr, label: 'Activate a product for QR codes', href: '/app/qr' });
    }
    return steps;
  }, [selected, snapshot, review, menu, connect, billing]);

  const completedSteps = setupSteps.filter((step) => step.done).length;
  const showSetup = review && menu && connect && completedSteps < setupSteps.length;

  const productRows = useMemo(() => {
    if (!billing) return [];
    const row = (
      access: { unlocked: boolean; status: string; endDate: string | null },
      title: string,
      icon: typeof Star,
      href: string,
      detail: string,
    ) => ({ title, icon, href, unlocked: access.unlocked, status: access.status, detail });
    const messages = review?.stats.privateFeedback ?? 0;
    const openQuotes = crm?.quotations.filter((q) => q.documentType === 'quotation' && ['draft', 'sent'].includes(q.status)).length ?? 0;
    return [
      [billing.quickReview, 'QuickReview', Star, '/app/quickreview',
        !review ? 'Reviews & inbox' : messages ? count(messages, 'private message') : 'No private messages'],
      [billing.quickConnect, 'QuickConnect', IdCard, '/app/quickconnect',
        !connect ? 'Digital business card' : connect.leadCount ? count(connect.leadCount, 'contact exchanged', 'contacts exchanged') : 'No contacts exchanged yet'],
      [billing.quickDesign, 'QuickDesign', Palette, '/app/quickdesign', designs ?? 'Posters for WhatsApp & Instagram'],
      [billing.quickMenu, 'QuickPick', ShoppingBag, '/app/quickcommerce',
        !menu ? 'Catalogue & Quick Revisit' : menu.itemCount ? count(menu.itemCount, 'menu item') : 'No menu items yet'],
      [billing.quickCrm, 'CRM', Users, CRM_BASE,
        !crm ? 'Quotes, invoices & follow-ups' : crm.customers.length ? `${count(crm.customers.length, 'customer')}, ${count(openQuotes, 'open quote')}` : 'No customers yet'],
      [billing.quickScan, 'QuickScan', ScanLine, '/app/quickscan', 'Scan cards, save to CRM'],
    ]
      .filter(([access]) => isProductAccessLive(access as { unlocked: boolean; status: string; endDate: string | null }))
      .map(([access, title, icon, href, detail]) =>
        row(access as { unlocked: boolean; status: string; endDate: string | null }, title as string, icon as typeof Star, href as string, detail as string),
      );
  }, [billing, review, connect, menu, crm, designs]);

  const crmPending = Boolean(billing?.quickCrm.unlocked && !crm && !crmFailed);
  const today = new Date();

  return (
    <div className="space-y-4 md:space-y-6">
      {selected && <div className="md:hidden"><LocationSwitcher /></div>}
      <header className={selected ? 'items-center justify-between gap-4 max-md:sr-only md:flex' : ''}>
        <div className="min-w-0">
          <h1 className="text-2xl/8 font-semibold tracking-[-0.02em]">
            Welcome{selected ? ' back' : ''}{user?.name?.trim() ? `, ${user.name.trim().split(/\s+/)[0]}` : ''}
          </h1>
          <p className="text-sm text-muted">
            {today.toLocaleDateString('en-IN', { weekday: 'long' })}, {today.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}
          </p>
          {!loading && !loadFailed && !locations.length ? (
            <p className="mt-2 text-sm text-body">Add your shop to start collecting reviews and sharing QR codes.</p>
          ) : null}
        </div>
        {selected && <Link to="/app/qr" className="hidden min-h-9 shrink-0 items-center gap-2 rounded-lg border border-(--color-control-border) bg-white px-3.5 font-semibold text-body hover:bg-paper md:inline-flex">
          <QrCode size={16} aria-hidden /> View QR codes
        </Link>}
      </header>

      {user?.emailVerified && !loading && !loadFailed && locations.length === 0 ? (
        <GoogleImportPanel onImported={() => void refresh()} />
      ) : null}

      {selected && (failed || crmFailed || (snapshot && (!billing || !menu || !connect || (reviewLive && !review)))) && (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 rounded-xl bg-amber-50 px-4 text-sm text-amber-800">
          Some location details couldn’t load.
          <button className="min-h-11 font-semibold underline" onClick={() => setAttempt((n) => n + 1)}>Retry</button>
        </div>
      )}

      {!user?.emailVerified ? (
        <div className="flex gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            Verify your email before creating a business.{' '}
            <Link className="font-semibold underline" to="/verify-email">
              Verify now
            </Link>
          </p>
        </div>
      ) : null}

      {selected && billing && (
        <section aria-label="Quick actions" className="grid grid-cols-4 gap-2 md:grid-cols-2 md:gap-3 xl:grid-cols-4">
          {isProductAccessLive(billing.quickReview) && (
            <QuickAction to="/app/quickreview" icon={Share2} label="Share review link" short="Share review" primary />
          )}
          {isProductAccessLive(billing.quickMenu) && menu?.menuUnlocked && menu.publicPath && (
            <QuickAction externalHref={menu.publicPath} icon={ShoppingBag} label="Customer menu" short="Customer menu" />
          )}
          {isProductAccessLive(billing.quickCrm) && (
            <QuickAction to={`${CRM_BASE}/quotations/new`} icon={FilePlus} label="New quotation" short="New quote" />
          )}
          {isProductAccessLive(billing.quickScan) && <QuickAction to="/app/quickscan" icon={ScanLine} label="Scan card" />}
          {isProductAccessLive(billing.quickDesign) && <QuickAction to="/app/quickdesign" icon={Palette} label="Make poster" />}
        </section>
      )}

      {loading || (selected && !failed && !snapshot) ? (
        <div role="status" className="flex flex-wrap gap-4 motion-safe:animate-pulse md:gap-6">
          <span className="sr-only">Loading location insights…</span>
          <div className="h-52 flex-[2_1_560px] rounded-xl border border-line bg-white" />
          <div className="h-52 flex-[1_1_320px] rounded-xl border border-line bg-white" />
        </div>
      ) : null}

      {selected && snapshot && (
        <div className="flex flex-wrap items-start gap-4 md:gap-6">
          <section className="min-w-0 flex-[2_1_560px] md:overflow-hidden md:rounded-xl md:border md:border-line md:bg-white">
            <h2 className={`flex items-center justify-between pb-4 md:border-b md:border-line md:px-5 md:pt-4 ${sectionTitle}`}>
              Needs your attention
              {attention.length > 0 && <span className="rounded-lg bg-blue-50 px-2 text-xs/[22px] text-brand-dark">{attention.length}</span>}
            </h2>
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white md:rounded-none md:border-0">
              {attention.map(({ icon: Icon = AlertCircle, ...item }) => (
                <li key={item.id} className="relative flex items-center gap-3 px-4 py-3 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-brand md:px-5 md:py-3.5">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tones[item.tone ?? 'blue']}`}><Icon size={18} aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <Link to={item.href} className="font-semibold [overflow-wrap:anywhere] outline-none after:absolute after:inset-0">
                      {item.short ? <Responsive short={item.short.title} long={item.title} /> : item.title}
                    </Link>
                    <p className={caption}>{item.short ? <Responsive short={item.short.detail} long={item.detail} /> : item.detail}</p>
                  </div>
                  <div className="hidden items-center gap-2 md:flex">
                    {item.mobile && <>
                      <a className={`relative ${iconButton}`} href={telHref(item.mobile)} aria-label="Call customer"><Phone size={16} aria-hidden /></a>
                      <a className={`relative ${iconButton}`} href={whatsAppHref(item.mobile)} aria-label="WhatsApp customer" target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden /></a>
                    </>}
                    <span aria-hidden className="inline-flex h-9 items-center rounded-lg border border-(--color-control-border) px-3.5 font-semibold whitespace-nowrap text-body">{item.action}</span>
                  </div>
                  <ChevronRight size={18} className="text-muted md:hidden" aria-hidden />
                </li>
              ))}
              {!attention.length && <li className="flex items-center gap-3 px-4 py-4 text-body md:px-5">
                {crmPending ? 'Checking your follow-ups…' : crmFailed || !billing || (reviewLive && !review) ? 'Activity is incomplete. Retry above.' : <>
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-green-50 text-green-700"><CheckCircle2 size={18} aria-hidden /></span>
                  You’re all caught up.
                </>}
              </li>}
            </ul>
          </section>
          {reviewLive && review && <section className="min-w-0 flex-[1_1_320px] md:overflow-hidden md:rounded-xl md:border md:border-line md:bg-white">
            <div className="flex items-center justify-between pb-4 md:border-b md:border-line md:px-5 md:pt-4">
              <div>
                <h2 className={sectionTitle}>Review activity</h2>
                <p className={`hidden md:block ${caption}`}>All time</p>
              </div>
              <Link to="/app/quickreview?tab=stats" className="-my-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">
                <Responsive short="Analytics" long="View analytics" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 md:px-4 md:pb-4">
              {([
                ['Page views', review.stats.pageViews, Eye, 'blue'],
                ['Star taps', review.stats.stars, Star, 'amber'],
                ['Google opens', review.stats.googleOpens, ExternalLink, 'green'],
                ['Private feedback', review.stats.privateFeedback, MessageSquare, 'purple'],
              ] as const).map(([label, value, Icon, tone]) => (
                <StatTile key={label} label={label} value={value.toLocaleString('en-IN')} icon={<Icon />} tone={tone} />
              ))}
            </div>
          </section>}
        </div>
      )}

      {showSetup && (
        <details className="group rounded-xl border border-line bg-white px-4 md:px-5">
          <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 font-semibold [&::-webkit-details-marker]:hidden">
            Setup checklist
            <span className="ml-auto text-sm font-medium text-muted">{completedSteps} of {setupSteps.length} complete</span>
            <ChevronRight size={16} className="text-muted transition-transform group-open:rotate-90" aria-hidden />
          </summary>
          <ProgressBar value={completedSteps} max={setupSteps.length} barClassName="bg-brand" />
          <ul className="my-2">
            {setupSteps.map((step) => (
              <li key={step.label}>
                <Link to={step.href} className="flex min-h-11 items-center gap-3 rounded-lg px-1.5 py-2 text-sm hover:bg-paper">
                  {step.done ? (
                    <CheckCircle2 className="size-5 shrink-0 text-green-700" aria-hidden />
                  ) : (
                    <span className="size-5 shrink-0 rounded-full border-2 border-(--color-toggle-off)" />
                  )}
                  <span className={step.done ? 'text-muted line-through' : 'font-medium'}>
                    {step.done && <span className="sr-only">Completed: </span>}{step.label}
                  </span>
                  <ChevronRight size={16} className="ml-auto shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      {/* On phones every app is already one tap away in the bottom navigation. */}
      {selected && productRows.length > 0 ? (
        <section className="hidden md:block">
          <h2 className={sectionTitle}>Your apps</h2>
          <p className={caption}>{productRows.every((r) => r.unlocked) ? 'All active for this location' : 'Access for this location'}</p>
          <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line xl:grid-cols-3">
            {productRows.map((row) => <ProductStatusCard key={row.title} {...row} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Responsive({ short, long }: { short: string; long: string }) {
  return <><span className="md:hidden">{short}</span><span className="hidden md:inline">{long}</span></>;
}

function QuickAction({
  to,
  externalHref,
  label,
  short,
  primary,
  icon: Icon,
}: {
  to?: string;
  externalHref?: string;
  label: string;
  short?: string;
  primary?: boolean;
  icon: typeof Star;
}) {
  const className = `flex min-h-19 flex-col items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-0.5 py-1.5 text-center text-xs/4 font-semibold md:min-h-12 md:flex-row md:justify-start md:gap-2.5 md:px-4 md:text-sm ${primary ? 'md:border-brand md:bg-brand md:text-white md:hover:bg-brand-dark' : 'hover:border-(--color-control-border) hover:text-brand-dark'}`;
  const body = (
    <>
      <Icon size={22} className={`text-brand md:size-[18px] ${primary ? 'md:text-white' : ''}`} aria-hidden />
      {short ? <Responsive short={short} long={label} /> : label}
    </>
  );
  if (externalHref) {
    return (
      <a href={externalHref} target="_blank" rel="noreferrer" className={className}>
        {body}
      </a>
    );
  }
  return (
    <Link to={to ?? '/app'} className={className}>
      {body}
    </Link>
  );
}

function ProductStatusCard({
  title,
  icon: Icon,
  status,
  unlocked,
  href,
  detail,
}: {
  title: string;
  icon: typeof Star;
  status: string;
  unlocked: boolean;
  href: string;
  detail: string;
}) {
  const next =
    unlocked ? 'Open' : status === 'PENDING_PAYMENT' ? 'Finish payment in billing' : 'Activate in billing';

  return (
    <Link
      to={unlocked ? href : '/app/subscription'}
      className="flex min-w-0 items-center gap-3 bg-white px-4 py-3.5 hover:bg-paper focus-visible:-outline-offset-2"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-brand-dark"><Icon size={18} aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-[13px]/5 text-muted">{unlocked ? detail : next}</p>
      </div>
      {!unlocked && <ProductStatusBadge unlocked={unlocked} status={status} />}
      <ChevronRight size={16} className="text-muted" aria-hidden />
    </Link>
  );
}
