import { computeCheckoutTotals, FULL_SUITE_DISCOUNT_RATE, FULL_SUITE_PRODUCT_COUNT } from './billing-bundle';
import { BILLING_PRODUCTS, isPurchasableForCheckout, monthlyPlanId, type ProductKey } from './billing-catalog';
import { deriveProductPlanStatus, isProductAccessLive, type ProductPlanStatus } from './product-access';
import type { RazorpayCheckoutPayload } from './razorpay-checkout';

export type Plan = { id: string; code: string; name: string; product: string; amountInr: number; durationDays: number };

export type ProductAccess = {
  unlocked: boolean;
  status: string;
  planId?: string | null;
  planName: string | null;
  startDate?: string | null;
  endDate: string | null;
  amountInr: number | null;
  pendingPaymentId: string | null;
  subscriptionId?: string | null;
};

export type Billing = { locationId: string; locationName: string; products: Record<ProductKey, ProductAccess>; plans: Plan[] };
export type PayMethod = 'RAZORPAY' | 'UPI' | 'CASH';
export type DesignQuota = { dailyUsed: number; dailyLimit: number; monthlyUsed: number; monthlyLimit: number };
export type CheckoutResult = { message: string; status: string; totalInr?: number; subscriptionIds?: string[]; razorpay?: RazorpayCheckoutPayload };

export type BillingRow = (typeof BILLING_PRODUCTS)[number] & {
  access: ProductAccess;
  status: ProductPlanStatus;
  live: boolean;
  trial: boolean;
  purchasable: boolean;
  /** The plan checkout would buy. */
  plan: Plan | undefined;
};

/** A checkout started on this page, kept so an unpaid Razorpay order can be reopened. */
export type Checkout = {
  keys: ProductKey[];
  names: string[];
  totalInr: number;
  endDate: string;
  subscriptionIds: string[];
  razorpay?: RazorpayCheckoutPayload;
  message: string;
};

export type Outcome =
  | { kind: 'paid'; checkout: Checkout }
  | { kind: 'requested'; checkout: Checkout }
  | { kind: 'failed'; checkout: Checkout; reason: string | null }
  | { kind: 'unfinished'; checkout: Checkout };

export const DISCOUNT_LABEL = `${Math.round(FULL_SUITE_DISCOUNT_RATE * 100)}%`;

export function billingRows(billing: Billing): BillingRow[] {
  return BILLING_PRODUCTS.map((product) => {
    const access = billing.products[product.key];
    const status = deriveProductPlanStatus(access);
    const planId = monthlyPlanId(billing.plans, product.planProduct);
    return {
      ...product,
      access,
      status,
      live: isProductAccessLive(access),
      trial: status === 'TRIAL' || (status === 'ACTIVE' && Boolean(access.planName?.toLowerCase().includes('trial'))),
      purchasable: isPurchasableForCheckout(access),
      plan: billing.plans.find((p) => p.id === planId),
    };
  });
}

export const totalsFor = (rows: BillingRow[]) =>
  computeCheckoutTotals(rows.flatMap((row) => (row.plan ? [{ product: row.plan.product, amountInr: row.plan.amountInr }] : [])));

export const bundleAvailable = (rows: BillingRow[]) =>
  rows.filter((row) => row.purchasable && row.plan).length === FULL_SUITE_PRODUCT_COUNT;

export const sumPaid = (rows: BillingRow[]) => rows.reduce((sum, row) => sum + (row.access.amountInr ?? 0), 0);

export const earliestEnd = (rows: BillingRow[]) =>
  rows.map((row) => row.access.endDate).filter((d): d is string => Boolean(d)).sort()[0] ?? null;

export const listNames = (names: string[]) =>
  names.length === FULL_SUITE_PRODUCT_COUNT ? `all ${FULL_SUITE_PRODUCT_COUNT} products`
    : names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const shortNames = (names: string[]) =>
  names.length <= 2 || names.length === FULL_SUITE_PRODUCT_COUNT ? listNames(names) : plural(names.length, 'product');

export function formatLongDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
export function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

const todayIso = () => new Date().toISOString().slice(0, 10);
export function addDays(days: number, from = todayIso()) {
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function daysLeftLabel(iso: string) {
  const days = Math.round((Date.parse(iso) - Date.parse(todayIso())) / 86_400_000);
  return days <= 0 ? 'ends today' : `${plural(days, 'day')} left`;
}
export const periodLabel = (days: number) => `for ${plural(days, 'day')}`;

/** Poster limits reset on the 1st of each month, India time. */
export function quotaResetLabel() {
  const ist = new Date(Date.now() + 5.5 * 3_600_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1))
    .toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export const isActivated = (checkout: Checkout, billing: Billing) =>
  checkout.subscriptionIds.length > 0 && checkout.keys.every((key) => {
    const access = billing.products[key];
    return access.unlocked && checkout.subscriptionIds.includes(access.subscriptionId ?? '');
  });

/** Keeps the existing trial and renewal warning. */
export function renewalNotice(rows: BillingRow[]) {
  const trials = rows.filter((row) => row.trial);
  const expired = rows.filter((row) => row.status === 'EXPIRED');
  const parts: string[] = [];
  if (trials.some((row) => row.access.endDate === todayIso())) parts.push('Your trial ends today.');
  else if (trials.length) {
    const end = earliestEnd(trials);
    parts.push(end ? `Your trial ends on ${formatLongDate(end)}.` : 'Your trial is ending soon.');
  }
  if (expired.length) parts.push(`${plural(expired.length, 'product')} ${expired.length === 1 ? 'needs' : 'need'} renewal.`);
  return parts.length ? `${parts.join(' ')} Choose what you want to keep. Everything you set up stays as it is.` : null;
}
