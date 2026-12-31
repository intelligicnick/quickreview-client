import { Lock, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../../lib/api';
import { useLocationContext } from '../../lib/location-context';
import { PageHeader } from '../PageHeader';
import { EmptyState, ErrorState, LoadingState, Panel } from '../ui';

/** Frame for loading, error and access states before CRM can render. */
export function CrmStatusFrame({ children }: { children: ReactNode }) {
  return (
    <div>
      <PageHeader title="CRM" back={false} />
      <div className="md:mt-6">{children}</div>
    </div>
  );
}

export function CrmLoading() {
  return <CrmStatusFrame><Panel flush><LoadingState label="Loading CRM" rows={4} /></Panel></CrmStatusFrame>;
}

export function CrmLoadError({ onRetry, description }: { onRetry: () => void; description?: string }) {
  return <CrmStatusFrame><Panel flush><ErrorState title="CRM didn’t load" description={description} onRetry={onRetry} /></Panel></CrmStatusFrame>;
}

type ProductAccess = {
  unlocked: boolean;
  status: string;
};

export function CrmSubscriptionGate({ children }: { children: ReactNode }) {
  const { selected, loading } = useLocationContext();
  const [attempt, setAttempt] = useState(0);
  const [access, setAccess] = useState<ProductAccess | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) {
      setAccess(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const billing = await api<{ products: { quickCrm: ProductAccess } }>(
          `/api/billing/locations/${selected.id}`,
        );
        if (!cancelled) {
          setAccess(billing.products.quickCrm);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setAccess(null);
          setError(err instanceof ApiError ? err.message : 'Could not load billing');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selected?.id, attempt]);

  if (!selected) {
    if (loading) return <CrmLoading />;
    return (
      <CrmStatusFrame>
        <EmptyState icon={<MapPin />} title="Choose a business" description="Add or select a business to use CRM."
          action={<Link to="/app/businesses" className="ui-btn">View businesses</Link>} />
      </CrmStatusFrame>
    );
  }

  if (error) return <CrmLoadError description={error} onRetry={() => { setError(null); setAttempt(attempt + 1); }} />;

  if (!access) return <CrmLoading />;

  if (!access.unlocked) {
    return (
      <CrmStatusFrame>
        <EmptyState icon={<Lock />} title="CRM needs a plan"
          description={`Customers, quotations and follow-ups unlock with an active CRM plan for ${selected.name}.`}
          action={<Link to="/app/subscription" className="ui-btn ui-btn-primary">View plans</Link>} />
      </CrmStatusFrame>
    );
  }

  return children;
}
