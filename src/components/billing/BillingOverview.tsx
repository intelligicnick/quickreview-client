import type { ReactNode } from 'react';
import { CircleAlert, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FULL_SUITE_PRODUCT_COUNT } from '../../lib/billing-bundle';
import {
  bundleAvailable, daysLeftLabel, DISCOUNT_LABEL, earliestEnd, formatLongDate, isActivated, listNames, plural,
  quotaResetLabel, renewalNotice, shortNames, sumPaid, totalsFor, type Billing, type BillingRow, type DesignQuota, type Outcome,
} from '../../lib/billing-view';
import { formatInr } from '../../lib/crm/format';
import { formatMerchantDate } from '../../lib/product-access';
import { Alert, Button, ListRow, MobileActionBar, Panel, ProgressBar, ResponsiveTable, StatusPill, useIsMobile } from '../ui';
import type { StatusPillVariant } from '../ui/StatusPill';
import { tableFix } from '../settings/shared';

function ProductPill({ row, failed }: { row: BillingRow; failed?: boolean }) {
  if (failed) return <StatusPill variant="expired" label="Payment failed" />;
  if (row.trial) return <StatusPill variant="offer" label="Trial" />;
  const pill: Record<BillingRow['status'], [StatusPillVariant, string]> = {
    ACTIVE: ['active', 'Active'], TRIAL: ['offer', 'Trial'], PENDING_PAYMENT: ['pending', 'Pending'],
    EXPIRED: ['expired', 'Expired'], NONE: ['neutral', 'Not started'],
  };
  const [variant, label] = pill[row.status];
  return <StatusPill variant={variant} label={label} dot={false} />;
}

function paidMessage(outcome: Outcome, billing: Billing) {
  const { checkout } = outcome;
  const what = shortNames(checkout.names);
  return isActivated(checkout, billing)
    ? `You’re on ${what}. Active until ${formatLongDate(checkout.endDate)}.`
    : `Payment received. ${what[0]!.toUpperCase()}${what.slice(1)} should activate in a few seconds.`;
}

export function BillingOverview({ billing, rows, quota, outcome, compareTo, onRetryPayment, onRefresh, retrying }: {
  billing: Billing;
  rows: BillingRow[];
  quota: DesignQuota | null;
  outcome: Outcome | null;
  compareTo: string;
  onRetryPayment: () => void;
  onRefresh: () => void;
  retrying: boolean;
}) {
  const mobile = useIsMobile();
  const live = rows.filter((row) => row.live);
  const pending = rows.filter((row) => row.status === 'PENDING_PAYMENT');
  const expired = rows.filter((row) => row.status === 'EXPIRED');
  const unpaid = outcome && (outcome.kind === 'failed' || outcome.kind === 'unfinished') ? outcome : null;
  const failed = unpaid?.kind === 'failed';
  const place = billing.locationName;

  const title = live.length === 1 ? `${live[0]!.name} plan`
    : live.length === FULL_SUITE_PRODUCT_COUNT ? `All ${FULL_SUITE_PRODUCT_COUNT} products`
    : live.length ? `${live.length} of ${FULL_SUITE_PRODUCT_COUNT} products`
    : pending.length ? 'Plan awaiting payment'
    : expired.length ? (expired.length === 1 ? `${expired[0]!.name} plan` : 'Your plans')
    : 'No active plan';
  const pill: [StatusPillVariant, string] = failed ? ['expired', 'Payment failed']
    : live.length && live.every((row) => row.trial) ? ['offer', 'Trial']
    : live.length ? ['active', 'Active']
    : pending.length ? ['pending', 'Payment pending']
    : expired.length ? ['expired', 'Expired']
    : ['neutral', 'Not started'];
  const paidTotal = sumPaid(live);
  const subtitle = live.length
    ? `${paidTotal ? `${formatInr(paidTotal)} for this period` : 'No charge for this period'}, for ${place}`
    : bundleAvailable(rows) ? `For ${place}. Save ${DISCOUNT_LABEL} when you take all ${FULL_SUITE_PRODUCT_COUNT} products.`
    : `For ${place}`;

  let detail: { label: string; text: string; amount?: number } | null = null;
  const nextEnd = earliestEnd(live);
  if (unpaid) {
    detail = { label: failed ? 'Amount due' : 'Payment not finished', text: capitalize(listNames(unpaid.checkout.names)), amount: unpaid.checkout.totalInr };
  } else if (pending.length) {
    detail = { label: 'Awaiting confirmation', text: capitalize(listNames(pending.map((row) => row.name))), amount: sumPaid(pending) };
  } else if (nextEnd) {
    const ending = live.filter((row) => row.access.endDate === nextEnd);
    const renewal = ending.every((row) => row.plan) ? totalsFor(ending).totalInr : undefined;
    detail = {
      label: ending.length === live.length ? (renewal ? 'Renewal' : 'Plan ends') : `Renewal for ${shortNames(ending.map((row) => row.name))}`,
      text: `${formatLongDate(nextEnd)}, ${daysLeftLabel(nextEnd)}`,
      amount: renewal || undefined,
    };
  } else if (expired.length) {
    const last = expired.map((row) => row.access.endDate ?? '').sort().pop();
    detail = { label: 'Plan ended', text: last ? formatLongDate(last) : capitalize(listNames(expired.map((row) => row.name))) };
  }

  const compare = (
    <Link to={compareTo} className={`ui-btn ${unpaid ? '' : 'ui-btn-primary'} max-md:min-h-12!`}>Compare plans</Link>
  );
  const payLabel = unpaid ? `Pay ${formatInr(unpaid.checkout.totalInr)}` : '';
  const notice = renewalNotice(rows);

  let banner: ReactNode = null;
  if (unpaid) {
    banner = (
      <div role="alert" className={`flex items-center gap-2.5 rounded-lg px-3.5 py-3 text-[13px]/5 ${failed ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>
        <CircleAlert size={16} aria-hidden className="max-md:mt-0.5 max-md:self-start" />
        <p className="min-w-0 flex-1">
          {unpaid.kind === 'failed'
            ? `Your payment of ${formatInr(unpaid.checkout.totalInr)} didn’t go through.${unpaid.reason ? ` ${unpaid.reason.replace(/\.?$/, '.')}` : ''} Try again to activate ${listNames(unpaid.checkout.names)}.`
            : `You closed the payment window before paying. Finish paying to activate ${listNames(unpaid.checkout.names)}.`}
        </p>
        {!mobile && <Button loading={retrying} onClick={onRetryPayment}>{payLabel}</Button>}
      </div>
    );
  } else if (outcome?.kind === 'paid') {
    banner = <Alert variant="success">{paidMessage(outcome, billing)}</Alert>;
  } else if (outcome?.kind === 'requested') {
    banner = <Alert variant="warning">{outcome.checkout.message}</Alert>;
  } else if (pending.length) {
    banner = (
      <Alert variant="warning">
        We’re waiting to confirm your payment for {listNames(pending.map((row) => row.name))}.{' '}
        <button type="button" onClick={onRefresh} className="cursor-pointer font-semibold underline">Check again</button>
      </Alert>
    );
  } else if (notice) {
    banner = <Alert variant="warning">{notice}</Alert>;
  }

  const isFailedRow = (row: BillingRow) => failed && unpaid.checkout.keys.includes(row.key);
  const held = rows.filter((row) => row.status !== 'NONE');
  const amount = (row: BillingRow) => (row.access.amountInr == null ? '–' : formatInr(row.access.amountInr));
  const until = (row: BillingRow) => (row.access.endDate ? formatMerchantDate(row.access.endDate) : '–');
  const untilPrefix = (row: BillingRow) => (row.status === 'EXPIRED' ? 'Ended' : 'Until');

  const table = held.length > 0 && (
    <div className={tableFix}>
      <ResponsiveTable
        label="Your plans"
        mobileRows={held.map((row) => (
          <ListRow key={row.key} title={row.name}
            subtitle={`${untilPrefix(row)} ${until(row)} · ${amount(row)}`}
            trailing={<ProductPill row={row} failed={isFailedRow(row)} />} />
        ))}
      >
        <thead>
          <tr>
            <th scope="col">Plan</th>
            <th scope="col">Status</th>
            <th scope="col">End date</th>
            <th scope="col" className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {held.map((row) => (
            <tr key={row.key}>
              <td className="h-14"><strong>{row.name}</strong></td>
              <td><ProductPill row={row} failed={isFailedRow(row)} /></td>
              <td className="whitespace-nowrap">{until(row)}</td>
              <td className="text-right">{amount(row)}</td>
            </tr>
          ))}
        </tbody>
      </ResponsiveTable>
    </div>
  );

  const design = rows.find((row) => row.key === 'quickDesign');
  const usage = quota && design?.live && quota.monthlyLimit > 0 ? (
    <Panel title="This month" subtitle={`Resets ${quotaResetLabel()}`}>
      <div className="flex flex-col gap-1.5 text-sm">
        <div className="flex items-center gap-3">
          <p className="flex-1 font-semibold">Posters</p>
          <p className="text-muted tabular-nums">{quota.monthlyUsed} of {quota.monthlyLimit} used</p>
        </div>
        <ProgressBar className="h-2!" value={quota.monthlyUsed} max={quota.monthlyLimit} aria-label="Posters used this month" />
        <p className="text-xs/[17px] text-muted">{Math.max(0, quota.dailyLimit - quota.dailyUsed)} of {quota.dailyLimit} left today</p>
      </div>
    </Panel>
  ) : null;

  const available = rows.filter((row) => row.status === 'NONE');
  const more = available.length > 0 && (
    <Panel title={held.length ? 'Not in your plan' : 'Available products'}>
      <ul className="flex flex-col gap-2.5 text-sm">
        {available.map((row) => (
          <li key={row.key} className="flex items-baseline gap-3">
            <span className="min-w-0 flex-1">{row.name}</span>
            {row.plan && <span className="text-muted tabular-nums">{formatInr(row.plan.amountInr)} for {plural(row.plan.durationDays, 'day')}</span>}
          </li>
        ))}
      </ul>
    </Panel>
  );

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {banner}
      <div className="flex flex-wrap items-start gap-4 md:gap-6">
        <div className="flex min-w-0 flex-[1.7_1_520px] flex-col gap-4 md:gap-6">
          <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-4 md:p-5">
            <div className="flex flex-wrap items-start gap-3">
              <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="text-xl/7 font-semibold tracking-[-0.01em]">{title}</h2>
                  <StatusPill variant={pill[0]} label={pill[1]} />
                </div>
                <p className="text-sm text-muted">{subtitle}</p>
              </div>
              {!mobile && compare}
            </div>
            {detail && (
              <div className="flex items-center gap-3 border-t border-line pt-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{detail.label}</p>
                  <p className="text-[13px]/[19px] text-muted">{detail.text}</p>
                </div>
                {detail.amount != null && <p className="text-base/[23px] font-semibold tabular-nums">{formatInr(detail.amount)}</p>}
              </div>
            )}
            {mobile && compare}
          </section>
          {mobile ? (
            <>
              {usage}
              {table && <><h2 className="font-semibold">Your plans</h2>{table}</>}
              {more}
            </>
          ) : !table ? more : (
            <Panel flush title="Your plans" subtitle="Each product has its own plan and end date"
              className="[&>div:last-child>div>div]:rounded-none [&>div:last-child>div>div]:border-0">
              {table}
            </Panel>
          )}
        </div>
        {(usage || (table && more)) && !mobile && <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">{usage}{table && more}</div>}
      </div>
      {unpaid && mobile && (
        <MobileActionBar hideNav>
          <Button loading={retrying} onClick={onRetryPayment}><Lock aria-hidden />{payLabel}</Button>
        </MobileActionBar>
      )}
    </div>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
