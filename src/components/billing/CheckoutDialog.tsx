import { Banknote, Check, CreditCard, Lock, Smartphone } from 'lucide-react';
import {
  addDays, DISCOUNT_LABEL, formatDay, formatLongDate, isActivated, plural, shortNames, totalsFor,
  type Billing, type BillingRow, type Checkout, type DesignQuota, type PayMethod,
} from '../../lib/billing-view';
import { formatInr } from '../../lib/crm/format';
import { Alert, Button, Dialog, MobileActionBar, MobileHeader, useIsMobile } from '../ui';

const METHODS: { id: PayMethod; label: string; hint: string; icon: typeof CreditCard }[] = [
  { id: 'RAZORPAY', label: 'Razorpay', hint: 'Pay online by card or UPI', icon: CreditCard },
  { id: 'UPI', label: 'UPI', hint: 'Pay our team directly. Starts once confirmed.', icon: Smartphone },
  { id: 'CASH', label: 'Cash', hint: 'Pay our team in person. Starts once confirmed.', icon: Banknote },
];

export function CheckoutDialog({ open, cart, place, method, busy, error, onMethod, onPay, onClose }: {
  open: boolean; cart: BillingRow[]; place: string; method: PayMethod; busy: boolean; error: string | null;
  onMethod: (method: PayMethod) => void; onPay: () => void; onClose: () => void;
}) {
  const mobile = useIsMobile();
  const totals = totalsFor(cart);
  const days = cart[0]?.plan?.durationDays ?? 0;
  const samePeriod = cart.every((row) => row.plan?.durationDays === days);
  const sharedPeriod = samePeriod && cart.length > 1;
  const period = (length: number) => `${formatDay(addDays(0))} to ${formatDay(addDays(length))}`;
  const online = method === 'RAZORPAY';
  const line = 'flex items-start gap-3 text-sm';
  return (
    <Dialog open={open} onClose={onClose} busy={busy} variant="side"
      title={`Get ${shortNames(cart.map((row) => row.name))}`}
      description={`For ${place}`}
      footer={<>
        {!mobile && <Button variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>}
        <Button loading={busy} disabled={!cart.length} onClick={onPay}>
          {!busy && online && <Lock aria-hidden />}
          {online ? `Pay ${formatInr(totals.totalInr)}` : `Confirm ${formatInr(totals.totalInr)} order`}
        </Button>
      </>}>
      <div className="flex flex-col gap-5">
        {error && <Alert variant="error">{error}</Alert>}
        <section aria-label="Order summary" className="flex flex-col gap-2.5 rounded-xl border border-line bg-white p-4 tabular-nums">
          {sharedPeriod && <p className="text-[13px]/[19px] text-muted">{period(days)}</p>}
          {cart.map((row) => (
            <p key={row.key} className={line}>
              <span className="min-w-0 flex-1 text-body">{row.name}{sharedPeriod ? '' : `, ${period(row.plan!.durationDays)}`}</span>
              <span>{formatInr(row.plan!.amountInr)}</span>
            </p>
          ))}
          {totals.discountInr > 0 && (
            <p className={line}>
              <span className="min-w-0 flex-1 text-body">All-products discount ({DISCOUNT_LABEL})</span>
              <span>−{formatInr(totals.discountInr)}</span>
            </p>
          )}
          <p className="flex items-center gap-3 border-t border-line pt-2.5 font-semibold">
            <span className="flex-1 text-base/[23px]">{online ? 'Pay today' : 'Total to pay'}</span>
            <span className="text-xl/[29px]">{formatInr(totals.totalInr)}</span>
          </p>
          <p className="text-[13px]/[19px] text-muted">
            One payment{samePeriod ? ` for ${plural(days, 'day')}` : ''}, including applicable taxes. Renew here when it ends.
          </p>
        </section>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-[13px]/[19px] font-medium text-body">Pay with</legend>
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
            {METHODS.map(({ id, label, hint, icon: Icon }) => (
              <label key={id} className="flex min-h-15 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-paper">
                <Icon size={20} aria-hidden className="text-body" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-[13px]/[19px] text-muted">{hint}</span>
                </span>
                <input type="radio" name="pay" className="size-5 shrink-0 accent-brand" checked={method === id} disabled={busy} onChange={() => onMethod(id)} />
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </Dialog>
  );
}

/** Full-screen confirmation on phones. */
export function PaymentSuccess({ checkout, billing, quota, onDone }: { checkout: Checkout; billing: Billing; quota: DesignQuota | null; onDone: () => void }) {
  const active = isActivated(checkout, billing);
  const single = checkout.names.length === 1;
  const items: [string, string, string][] = [
    [single ? checkout.names[0]! : 'Products', single ? `For ${billing.locationName}` : checkout.names.join(', '), active ? 'Active' : 'Activating'],
  ];
  if (quota && checkout.keys.includes('quickDesign')) items.push(['Posters', `${quota.dailyLimit} a day`, `${quota.monthlyLimit} a month`]);
  items.push(['Renewal', 'Renew here when it ends', formatLongDate(checkout.endDate)]);
  return (
    <div>
      <MobileHeader title="Plan updated" close onBack={onDone} />
      <div className="flex flex-col gap-4">
        <div role="status" className="flex flex-col items-center gap-2 px-2 pt-10 pb-2 text-center">
          <span className="grid size-14 place-items-center rounded-lg bg-green-50 text-green-700"><Check size={28} aria-hidden /></span>
          <h2 className="text-[22px]/[30px] font-semibold">
            {active ? `You’re on ${shortNames(checkout.names)}` : 'Payment received'}
          </h2>
          <p className="text-muted">{formatInr(checkout.totalInr)} paid with Razorpay{active ? '' : '. Your plan should activate in a few seconds.'}</p>
        </div>
        <ul className="divide-y divide-line rounded-xl border border-line bg-white">
          {items.map(([label, hint, value]) => (
            <li key={label} className="flex items-center gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{label}</p>
                <p className="text-[13px]/[19px] text-muted">{hint}</p>
              </div>
              <p className="shrink-0 font-semibold">{value}</p>
            </li>
          ))}
        </ul>
      </div>
      <MobileActionBar hideNav><Button onClick={onDone}>Done</Button></MobileActionBar>
    </div>
  );
}
