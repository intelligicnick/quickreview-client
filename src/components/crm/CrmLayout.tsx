import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { CrmProvider, useCrm } from '../../lib/crm/context';
import { LoadingState, useIsMobile } from '../ui';
import { CrmActionsProvider } from './CrmActions';
import { CrmChrome, crmSegment } from './CrmChrome';
import { CrmLoadError, CrmLoading, CrmSubscriptionGate } from './CrmSubscriptionGate';
import { DocView } from './DocView';
import './crm.css';

function CrmLayoutInner() {
  const { pathname, search } = useLocation();
  const { state, ready, loadFailed, reload } = useCrm();
  const mobile = useIsMobile();
  const segment = crmSegment(pathname);
  const docId = new URLSearchParams(search).get('doc');

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  if (!ready) return <CrmLoading />;
  const onboarded = Boolean(state.profile?.onboardedAt);
  if (loadFailed && !onboarded) return <CrmLoadError onRetry={reload} />;

  const standalone = segment === 'onboarding' || segment === 'search' || segment.includes('/');
  const doc = onboarded && docId && (!standalone || /^customers\/(?!new$)[^/]+$/.test(segment)) ? <DocView id={docId} /> : null;
  if (doc && mobile) return doc;
  return (
    <div className="min-w-0 md:flex md:flex-col md:gap-6">
      {!mobile && onboarded && !standalone && <CrmChrome />}
      <Suspense fallback={<LoadingState label="Loading" />}><Outlet /></Suspense>
      {doc}
    </div>
  );
}

export function CrmLayout() {
  return (
    <CrmProvider>
      <CrmSubscriptionGate>
        <CrmActionsProvider>
          <CrmLayoutInner />
        </CrmActionsProvider>
      </CrmSubscriptionGate>
    </CrmProvider>
  );
}
