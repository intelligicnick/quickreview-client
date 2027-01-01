import type { ProductAccessLike } from './product-access';
import { deriveProductPlanStatus, formatMerchantDate } from './product-access';
import { isTrialPlanCode } from './plan-codes';

export type ProductKey =
  | 'quickReview'
  | 'quickMenu'
  | 'quickConnect'
  | 'quickDesign'
  | 'quickScan'
  | 'quickCrm';

export const BILLING_PRODUCTS: {
  key: ProductKey;
  name: string;
  planProduct: string;
  badge: string;
  blurb: string;
}[] = [
  { key: 'quickReview', name: 'QuickReview', planProduct: 'QUICK_REVIEW', badge: 'R', blurb: 'Get more Google reviews from guests' },
  { key: 'quickMenu', name: 'QuickPick', planProduct: 'QUICK_MENU', badge: 'P', blurb: 'Put your menu or catalogue online' },
  { key: 'quickConnect', name: 'QuickConnect', planProduct: 'QUICK_CONNECT', badge: 'N', blurb: 'Share your details with one scan' },
  { key: 'quickDesign', name: 'QuickDesign', planProduct: 'QUICK_DESIGN', badge: 'D', blurb: 'Make posters for social media' },
  { key: 'quickScan', name: 'QuickScan', planProduct: 'QUICK_SCAN', badge: 'S', blurb: 'Turn paper business cards into contacts' },
  { key: 'quickCrm', name: 'CRM', planProduct: 'QUICK_CRM', badge: 'M', blurb: 'Keep track of customers and sales' },
];

/** What each product unlocks, for the plan comparison. */
export const PRODUCT_FEATURES: Record<ProductKey, string[]> = {
  quickReview: ['Review page and QR code', 'AI review drafts', 'Private feedback inbox'],
  quickMenu: ['Digital menu or catalogue', 'Guest orders', 'Quick Revisit rewards'],
  quickConnect: ['Digital business card', 'Contacts exchanged when visitors share details'],
  quickDesign: ['Posters for offers and festivals'],
  quickScan: ['Scan business cards with your camera', 'Save contacts to CRM'],
  quickCrm: ['Customers and follow-ups', 'Quotations and invoices', 'Sales and payments'],
};

export function isPurchasableForCheckout(access: ProductAccessLike & { planName?: string | null }): boolean {
  const status = deriveProductPlanStatus(access);
  if (status === 'PENDING_PAYMENT') return false;
  if (status === 'NONE' || status === 'EXPIRED') return true;
  if (status === 'ACTIVE' && access.planName?.toLowerCase().includes('trial')) return true;
  return false;
}

export function trialStatusLabel(access: ProductAccessLike & { planName?: string | null }): string | null {
  const status = deriveProductPlanStatus(access);
  if (status === 'EXPIRED') return 'Expired';
  if (status !== 'ACTIVE' || !access.planName?.toLowerCase().includes('trial')) return null;
  if (!access.endDate) return 'Trial ending soon';
  const today = new Date().toISOString().slice(0, 10);
  if (access.endDate === today) return 'Trial ends today';
  if (access.endDate < today) return 'Trial ended';
  return `Trial ends ${formatMerchantDate(access.endDate)}`;
}

export function monthlyPlanId(
  plans: { id: string; product: string; code: string }[],
  planProduct: string,
): string | undefined {
  return plans.find((p) => p.product === planProduct && !isTrialPlanCode(p.code))?.id;
}
