import type { ProductKey } from './billing-catalog';
import { isProductAccessLive, type ProductAccessLike } from './product-access';
import { CRM_BASE } from './crm/paths';

export type LocationProductAccess = Partial<Record<ProductKey, ProductAccessLike>>;

/** Nav/search paths that require a live plan; management routes are omitted. */
const PATH_PRODUCT: { prefix: string; key: ProductKey }[] = [
  { prefix: '/app/quickreview', key: 'quickReview' },
  { prefix: '/app/quickconnect', key: 'quickConnect' },
  { prefix: '/app/quickdesign', key: 'quickDesign' },
  { prefix: '/app/quickcommerce', key: 'quickMenu' },
  { prefix: '/app/quickmenu', key: 'quickMenu' },
  { prefix: CRM_BASE, key: 'quickCrm' },
  { prefix: '/app/quickscan', key: 'quickScan' },
];

export function productKeyForMerchantPath(path: string): ProductKey | null {
  const p = path.split('?')[0]!;
  for (const { prefix, key } of PATH_PRODUCT) {
    if (p === prefix || p.startsWith(`${prefix}/`)) return key;
  }
  return null;
}

export function isMerchantProductLive(
  products: LocationProductAccess | null | undefined,
  key: ProductKey,
): boolean {
  const access = products?.[key];
  return Boolean(access && isProductAccessLive(access));
}

export function isMerchantPathVisible(
  path: string,
  products: LocationProductAccess | null | undefined,
  billingReady: boolean,
): boolean {
  const key = productKeyForMerchantPath(path);
  if (!key) return true;
  if (!billingReady) return false;
  return isMerchantProductLive(products, key);
}

export function liveProductKeys(products: LocationProductAccess): ProductKey[] {
  return (Object.keys(products) as ProductKey[]).filter((key) => isMerchantProductLive(products, key));
}

export function filterMerchantNavItems<T extends { to: string }>(
  items: T[],
  products: LocationProductAccess | null | undefined,
  billingReady: boolean,
): T[] {
  return items.filter((item) => isMerchantPathVisible(item.to, products, billingReady));
}