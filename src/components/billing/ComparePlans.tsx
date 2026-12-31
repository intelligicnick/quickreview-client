import type { ReactNode } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FULL_SUITE_PRODUCT_COUNT } from '../../lib/billing-bundle';
import { PRODUCT_FEATURES, trialStatusLabel, type ProductKey } from '../../lib/billing-catalog';
import { bundleAvailable, DISCOUNT_LABEL, periodLabel, plural, renewalNotice, totalsFor, type BillingRow, type DesignQuota } from '../../lib/billing-view';
import { formatInr } from '../../lib/crm/format';
import { PageHeader } from '../PageHeader';
import { Alert, Button, MobileActionBar, StatusPill, useIsMobile } from '../ui';

function PlanCard({ name, badge, price, was, period, description, action, features, wide }: {
  name: string; badge?: ReactNode; price?: number; was?: number; period?: string; description: string;
  action: ReactNode; features: string[]; wide?: boolean;
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-white p-4 md:p-5 ${wide ? 'col-span-full lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center lg:gap-x-10' : ''}`}>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="flex-1 text-lg/[26px] font-semibold">{name}</h2>
          {badge}
        </div>
        {price != null && (
          <p className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-[28px]/9 font-semibold tracking-[-0.02em] tabular-nums">{formatInr(price)}</span>
            {was != null && <s className="text-sm text-muted tabular-nums"><span className="sr-only">was </span>{formatInr(was)}</s>}
            <span className="text-[13px]/[19px] text-muted">{period}</span>
          </p>
        )}
        <p className="text-sm text-muted">{description}</p>
        {action}
      </div>
      <ul className={`grid content-start gap-3 border-t border-line pt-3 text-sm text-body ${wide ? 'grid-cols-2 lg:grid-cols-3 lg:border-t-0 lg:border-l lg:py-2 lg:pl-10' : ''}`}>
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2">
            <Check size={16} aria-hidden className="mt-0.5 text-(--color-success)" />{feature}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ComparePlans({ rows, selected, quota, backTo, onToggle, onChooseBundle, onContinue }: {
  rows: BillingRow[];
  selected: ProductKey[];
  quota: DesignQuota | null;
  backTo: string;
  onToggle: (key: ProductKey) => void;
  onChooseBundle: () => void;
  onContinue: () => void;
}) {
  const mobile = useIsMobile();
  const buyable = rows.filter((row) => row.purchasable && row.plan);
  const cart = buyable.filter((row) => selected.includes(row.key));
  const totals = totalsFor(cart);
  const bundle = bundleAvailable(rows) ? totalsFor(rows) : null;
  const days = buyable[0]?.plan?.durationDays ?? rows.find((row) => row.plan)?.plan?.durationDays;
  const notice = renewalNotice(rows);
  const description = !buyable.length ? 'Nothing to buy for this location right now.'
    : `${bundle ? `Pick single products, or take all ${FULL_SUITE_PRODUCT_COUNT} and save ${DISCOUNT_LABEL}.` : 'Pick the products you need.'}${days ? ` Each payment covers ${plural(days, 'day')}.` : ''}`;

  // Keep what can be bought ahead of what is already owned.
  const ordered = [...buyable, ...rows.filter((row) => !buyable.includes(row))];

  const summary = cart.length
    ? `${plural(cart.length, 'product')} · ${formatInr(totals.totalInr)}`
    : 'Select at least one product to continue.';
  const saving = totals.discountInr > 0 ? `You save ${formatInr(totals.discountInr)}` : null;
  const next = <Button disabled={!cart.length} onClick={onContinue}>Continue to pay</Button>;

  return (
    <div>
      {mobile ? <PageHeader title="Choose a plan" back={backTo} /> : (
        <div className="flex flex-col gap-6">
          <Link to={backTo} className="inline-flex min-h-9 items-center gap-2 self-start rounded-lg px-1 font-semibold text-brand hover:text-brand-dark">
            <ArrowLeft size={16} aria-hidden />Plans and billing
          </Link>
          <PageHeader icon={false} title="Choose a plan" description={description} />
        </div>
      )}
      <div className="flex flex-col gap-4 md:mt-6 md:gap-6">
        {mobile && <p className="text-sm text-muted">{description}</p>}
        {notice && <Alert variant="warning">{notice}</Alert>}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-4">
          {bundle && (
            <PlanCard wide name={`All ${FULL_SUITE_PRODUCT_COUNT} products`} badge={<StatusPill variant="active" dot={false} label={`Save ${DISCOUNT_LABEL}`} />}
              price={bundle.totalInr} was={bundle.subtotalInr} period={days ? periodLabel(days) : undefined}
              description="Every QuickReview product in one payment"
              action={<Button variant="secondary" className="md:min-h-10!" onClick={onChooseBundle}>Choose all {FULL_SUITE_PRODUCT_COUNT}</Button>}
              features={rows.map((row) => row.name)} />
          )}
          {ordered.map((row) => {
            const canBuy = buyable.includes(row);
            const on = canBuy && selected.includes(row.key);
            const owned = row.live && !row.purchasable;
            const features = row.key === 'quickDesign' && quota
              ? [...PRODUCT_FEATURES.quickDesign, `${quota.monthlyLimit} posters a month, ${quota.dailyLimit} a day`]
              : PRODUCT_FEATURES[row.key];
            const status = trialStatusLabel(row.access);
            return (
              <PlanCard key={row.key} name={row.name}
                badge={owned ? <StatusPill variant="offer" label="Your plan" />
                  : status ? <StatusPill variant={row.status === 'EXPIRED' ? 'expired' : 'pending'} label={status} /> : undefined}
                price={row.plan?.amountInr} period={row.plan && periodLabel(row.plan.durationDays)}
                description={row.blurb} features={features}
                action={canBuy ? (
                  <Button variant="secondary" role="checkbox" aria-checked={on} aria-label={`${on ? 'Selected' : 'Select'} ${row.name}`} onClick={() => onToggle(row.key)}
                    className={`md:min-h-10! ${on ? 'border-brand! text-brand-dark!' : ''}`}>
                    <span aria-hidden className={`grid size-[18px] place-items-center rounded border ${on ? 'border-brand bg-brand text-white' : 'border-(--color-toggle-off) bg-white'}`}>
                      {on && <Check size={14} />}
                    </span>
                    {on ? 'Selected' : 'Select'}
                  </Button>
                ) : (
                  <Button variant="secondary" disabled className="md:min-h-10!">
                    {owned ? 'Current plan' : row.status === 'PENDING_PAYMENT' ? 'Payment pending' : 'Unavailable'}
                  </Button>
                )} />
            );
          })}
        </div>
        {buyable.length > 0 && (mobile ? (
          <MobileActionBar hideNav className="items-center">
            <div role="status" className="min-w-0 flex-1 text-sm">
              <p className="font-semibold tabular-nums">{summary}</p>
              {saving && <p className="text-xs/[17px] text-green-700">{saving}</p>}
            </div>
            {next}
          </MobileActionBar>
        ) : (
          <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 shadow-(--shadow-save-bar)">
            <p role="status" className="min-w-0 flex-1 font-medium tabular-nums">
              {summary}{saving && <span className="ml-2 font-normal text-green-700">{saving}</span>}
            </p>
            {next}
          </div>
        ))}
      </div>
    </div>
  );
}
