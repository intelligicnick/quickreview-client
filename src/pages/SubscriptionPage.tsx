import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { MapPin } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { BillingOverview } from '../components/billing/BillingOverview';
import { CheckoutDialog, PaymentSuccess } from '../components/billing/CheckoutDialog';
import { ComparePlans } from '../components/billing/ComparePlans';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState, Panel, useIsMobile } from '../components/ui';
import { api, ApiError } from '../lib/api';
import type { ProductKey } from '../lib/billing-catalog';
import {
  addDays, billingRows, isActivated, totalsFor,
  type Billing, type Checkout, type CheckoutResult, type DesignQuota, type Outcome, type PayMethod,
} from '../lib/billing-view';
import { loadLocationBilling } from '../lib/location-billing';
import { useLocationContext } from '../lib/location-context';
import { openRazorpayCheckout } from '../lib/razorpay-checkout';

const BASE = '/app/subscription';
const buyableKeys = (billing: Billing) => billingRows(billing).filter((row) => row.purchasable && row.plan).map((row) => row.key);

export function SubscriptionPage() {
  const { selected, loading } = useLocationContext();
  if (selected) return <LocationBilling key={selected.id} locationId={selected.id} />;
  return (
    <div>
      <PageHeader title="Plans and billing" description="Your plans and payments" back="/app/more" />
      <div className="md:mt-6">
        {loading ? <LoadingState label="Loading locations" /> : (
          <EmptyState icon={<MapPin />} title="No location yet" description="Add a location to see available plans and manage billing."
            action={<Link className="ui-btn ui-btn-primary" to="/app/businesses">Manage businesses</Link>} />
        )}
      </div>
    </div>
  );
}

function LocationBilling({ locationId }: { locationId: string }) {
  const mobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const comparing = params.get('view') === 'plans';
  const [billing, setBilling] = useState<Billing | null>(null);
  const [quota, setQuota] = useState<DesignQuota | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<ProductKey[]>([]);
  const [payMethod, setPayMethod] = useState<PayMethod>('RAZORPAY');
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const mounted = useRef(true);

  const path = `/api/billing/locations/${locationId}`;

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await loadLocationBilling<Billing>(locationId);
      setBilling(data);
      setSelectedKeys(buyableKeys(data));
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load billing');
    }
  }, [locationId]);

  useEffect(() => {
    mounted.current = true;
    void load();
    api<{ quota?: DesignQuota }>(`/api/locations/${locationId}/quickdesign`)
      .then((hub) => setQuota(hub.quota ?? null), () => undefined);
    return () => { mounted.current = false; };
  }, [load, locationId]);

  useEffect(() => { window.scrollTo(0, 0); }, [comparing]);

  async function reload() {
    const data = await api<Billing>(path);
    setBilling(data);
    setSelectedKeys(buyableKeys(data));
    return data;
  }

  const rows = useMemo(() => (billing ? billingRows(billing) : []), [billing]);
  const cart = rows.filter((row) => row.purchasable && row.plan && selectedKeys.includes(row.key));

  function finish(next: Outcome) {
    if (!mounted.current) return;
    setOutcome(next);
    setParams({}, { replace: true });
    window.scrollTo(0, 0);
  }

  async function confirmPaid(checkout: Checkout) {
    finish({ kind: 'paid', checkout });
    // Activation arrives through Razorpay's webhook, usually within seconds.
    for (let attempt = 0; attempt < 5 && mounted.current; attempt++) {
      if (attempt) await new Promise((resolve) => setTimeout(resolve, 2500));
      const data = await reload().catch(() => null);
      if (data && isActivated(checkout, data)) return;
    }
  }

  async function openPayment(checkout: Checkout) {
    if (!checkout.razorpay) return;
    // A native modal dialog would sit above Razorpay's window and block it.
    flushSync(() => setReviewing(false));
    setBusy(true);
    try {
      await openRazorpayCheckout(checkout.razorpay, () => void confirmPaid(checkout), (failure) => {
        finish(failure ? { kind: 'failed', checkout, reason: failure.reason } : { kind: 'unfinished', checkout });
        void reload().catch(() => undefined);
      });
    } catch {
      finish({ kind: 'failed', checkout, reason: 'The payment window didn’t load' });
      void reload().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function runCheckout() {
    if (!cart.length || busy) return;
    setBusy(true);
    setCheckoutError(null);
    try {
      const result = await api<CheckoutResult>(`${path}/checkout`, {
        method: 'POST',
        body: { planIds: cart.map((row) => row.plan!.id), provider: payMethod },
      });
      const checkout: Checkout = {
        keys: cart.map((row) => row.key),
        names: cart.map((row) => row.name),
        totalInr: result.totalInr ?? totalsFor(cart).totalInr,
        endDate: addDays(Math.min(...cart.map(row => row.plan!.durationDays))),
        subscriptionIds: result.subscriptionIds ?? [],
        razorpay: result.razorpay,
        message: result.message,
      };
      if (checkout.razorpay) {
        await openPayment(checkout);
      } else {
        setReviewing(false);
        finish({ kind: 'requested', checkout });
        await reload().catch(() => undefined);
      }
    } catch (err) {
      setCheckoutError(err instanceof ApiError ? err.message : 'Checkout failed. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  function review() {
    setCheckoutError(null);
    setReviewing(true);
  }

  if (billing && outcome?.kind === 'paid' && mobile) {
    return <PaymentSuccess checkout={outcome.checkout} billing={billing} quota={quota} onDone={() => setOutcome(null)} />;
  }

  if (billing && comparing) {
    return (
      <>
        <ComparePlans rows={rows} selected={selectedKeys} quota={quota} backTo={BASE}
          onToggle={(key) => setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))}
          onChooseBundle={() => { setSelectedKeys(buyableKeys(billing)); review(); }}
          onContinue={review} />
        <CheckoutDialog open={reviewing} cart={cart} place={billing.locationName} method={payMethod} busy={busy}
          error={checkoutError} onMethod={setPayMethod} onPay={() => void runCheckout()} onClose={() => setReviewing(false)} />
      </>
    );
  }

  return (
    <div>
      <PageHeader title="Plans and billing" description="Your plans and payments" back="/app/more" />
      <div className="md:mt-6">
        {billing ? (
          <BillingOverview billing={billing} rows={rows} quota={quota} outcome={outcome} compareTo={`${BASE}?view=plans`}
            retrying={busy} onRetryPayment={() => outcome && void openPayment(outcome.checkout)}
            onRefresh={() => void reload().catch(() => undefined)} />
        ) : (
          <Panel flush>
            {loadError ? <ErrorState title="Billing didn’t load" description={loadError} onRetry={() => void load()} />
              : <LoadingState label="Loading billing" />}
          </Panel>
        )}
      </div>
    </div>
  );
}
