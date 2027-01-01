import { useEffect, useState } from 'react';
import type { ProductKey } from '../lib/billing-catalog';
import { loadLocationBilling } from '../lib/location-billing';
import type { LocationProductAccess } from '../lib/merchant-product-visibility';
import { deriveProductPlanStatus, formatMerchantDate, isPlanExpired } from '../lib/product-access';

type ProductAccess = {
  unlocked: boolean;
  status: string;
  endDate: string | null;
  pendingPaymentId: string | null;
};

type Billing = {
  products: Record<ProductKey, ProductAccess>;
};

export function useLocationBillingSummary(locationId: string | null) {
  const [expiredDate, setExpiredDate] = useState<string | null>(null);
  const [expiredCount, setExpiredCount] = useState(0);
  const [products, setProducts] = useState<LocationProductAccess | null>(null);
  const [billingReady, setBillingReady] = useState(false);

  useEffect(() => {
    if (!locationId) {
      setExpiredDate(null);
      setExpiredCount(0);
      setProducts(null);
      setBillingReady(false);
      return;
    }
    let cancelled = false;
    setBillingReady(false);
    void (async () => {
      try {
        const billing = await loadLocationBilling<Billing>(locationId);
        if (cancelled) return;
        setProducts(billing.products);
        const rows = Object.values(billing.products);
        const expired = rows.filter((p) => deriveProductPlanStatus(p) === 'EXPIRED');
        setExpiredCount(expired.length);
        const latest = expired
          .map((p) => p.endDate)
          .filter(Boolean)
          .sort()
          .pop();
        setExpiredDate(latest ?? null);
        setBillingReady(true);
      } catch {
        if (!cancelled) {
          setExpiredCount(0);
          setExpiredDate(null);
          setProducts(null);
          setBillingReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locationId]);

  return {
    expiredCount,
    expiredLabel: expiredDate && isPlanExpired(expiredDate) ? formatMerchantDate(expiredDate) : null,
    products,
    billingReady,
  };
}
