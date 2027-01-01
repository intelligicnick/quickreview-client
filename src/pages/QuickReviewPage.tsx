import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ChartColumn, Check, Copy, Download, Inbox, Lock, MapPin, QrCode, Sparkles } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { QrCodePreview } from '../components/QrCodePreview';
import { ReviewAnalytics } from '../components/review/ReviewAnalytics';
import { MobileGuestPreview, ReviewGuestPreview } from '../components/review/ReviewGuestPreview';
import { ReviewInbox } from '../components/review/ReviewInbox';
import { ReviewSettings, useReviewSettings } from '../components/review/ReviewSettings';
import { ReviewShare, useCopyLink } from '../components/review/ReviewShare';
import { cardClass, errorMessage, type InboxItem, type ReviewSummary } from '../components/review/review-data';
import { EmptyState, ErrorState, LoadingState, SplitLayout, Tabs, Button, useIsMobile } from '../components/ui';
import { downloadQrPng } from '../components/ui/QRCard';
import { api } from '../lib/api';
import { useLocationContext, type LocationOption } from '../lib/location-context';
import { qrAppearanceFromContrib, whatsappSharesFromContrib } from '../lib/plugins/contrib';
import { usePluginContrib } from '../lib/plugins/usePluginContrib';
import { isProductAccessLive, productAccessGateReason } from '../lib/product-access';

type Tab = 'qr' | 'stats' | 'inbox' | 'settings';

function useTab() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = raw === 'stats' || raw === 'inbox' || raw === 'settings' ? raw : 'qr';
  const setTab = (next: Tab) => setParams(next === 'qr' ? {} : { tab: next }, { replace: true });
  return { tab, setTab, params, setParams };
}

function Frame({ live, actions, children }: { live?: boolean; actions?: ReactNode; children: ReactNode }) {
  const mobile = useIsMobile();
  const { tab, setTab } = useTab();
  return (
    <div className="md:flex md:flex-col md:gap-6">
      <PageHeader
        title="QuickReview"
        mobileTitle="Reviews"
        description="Guests can review you on Google or message you privately, whatever their rating."
        status={live && (!mobile || tab === 'qr') ? { variant: 'live' } : undefined}
        actions={actions}
      />
      <Tabs<Tab>
        attached
        aria-label="QuickReview sections"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'qr', label: mobile ? 'Share' : 'QR & link', icon: <QrCode /> },
          { id: 'stats', label: 'Analytics', icon: <ChartColumn /> },
          { id: 'inbox', label: 'Inbox', icon: <Inbox /> },
          { id: 'settings', label: 'AI settings', icon: <Sparkles /> },
        ]}
      />
      <div className="flex flex-col gap-4 max-md:pt-1 md:gap-6">{children}</div>
    </div>
  );
}

const loading = <div className={cardClass}><LoadingState label="Loading QuickReview" rows={4} /></div>;

const PLACEHOLDER_LOCATION: LocationOption = {
  id: '',
  name: 'Your shop',
  businessId: '',
  businessName: 'Your shop',
  status: 'ACTIVE',
};

const PLACEHOLDER_SUMMARY: ReviewSummary = {
  reviewCode: 'preview',
  publicPath: '/r/preview',
  publicUrl: '/r/preview',
  googlePlaceId: null,
  googleReviewUrl: null,
  reviewAccess: { unlocked: false, status: 'NONE' },
  aiKeywords: [],
  aiReviewQuestions: [],
  guestReviewQuestions: [],
  stats: { pageViews: 0, stars: 0, privateFeedback: 0, googleOpens: 0 },
};

export function QuickReviewPage() {
  const { selected, loading: locating } = useLocationContext();
  const mobile = useIsMobile();
  const { tab } = useTab();
  if (selected) return <Loader key={selected.id} location={selected} />;
  const lockedShare = (
    <ReviewShare
      summary={PLACEHOLDER_SUMMARY}
      location={PLACEHOLDER_LOCATION}
      appearance={null}
      shares={[]}
      locked
      lockReason="inactive"
      unlockTo="/app"
      unlockLabel="Add your first location"
      unlockMessage="Import your shop from Google to unlock your QR code and link."
      onPreview={() => undefined}
      onInbox={() => undefined}
    />
  );
  return (
    <Frame>
      {locating ? loading : tab === 'qr' ? (
        mobile ? lockedShare : (
          <div className="[&>div>div:first-child]:flex-[2.4_1_560px]">
            <SplitLayout aside={<ReviewGuestPreview locationName={PLACEHOLDER_LOCATION.name} locked />}>{lockedShare}</SplitLayout>
          </div>
        )
      ) : (
        <EmptyState
          icon={<MapPin />}
          title="Pick a location first"
          description="Import your shop from Google on the Dashboard."
          action={<Link to="/app" className="ui-btn ui-btn-primary">Go to Dashboard</Link>}
        />
      )}
    </Frame>
  );
}

function Loader({ location }: { location: LocationOption }) {
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<ReviewSummary>(`/api/locations/${location.id}/quickreview`).then(
      (data) => !cancelled && setSummary(data),
      (err) => !cancelled && setError(errorMessage(err, 'Check your connection and try again.')),
    );
    return () => {
      cancelled = true;
    };
  }, [location.id, attempt]);

  if (summary) return <Hub location={location} summary={summary} />;
  return (
    <Frame>
      {error ? (
        <div className={cardClass}>
          <ErrorState title="QuickReview didn’t load" description={error} onRetry={() => { setError(null); setAttempt((n) => n + 1); }} />
        </div>
      ) : loading}
    </Frame>
  );
}

function Hub({ location, summary }: { location: LocationOption; summary: ReviewSummary }) {
  const mobile = useIsMobile();
  const navigate = useNavigate();
  const route = useLocation();
  const { tab, setTab, params, setParams } = useTab();
  const contrib = usePluginContrib(location.businessId, 'quickreview.qr', location.id);
  const appearance = qrAppearanceFromContrib(contrib);
  const settings = useReviewSettings(location.id, summary);
  const { copied, copy, feedback } = useCopyLink(summary.publicUrl);
  const qr = useRef<HTMLDivElement>(null);
  const [inbox, setInbox] = useState<InboxItem[] | null>(null);
  const [inboxFailed, setInboxFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const live = Boolean(summary.reviewAccess) && isProductAccessLive(summary.reviewAccess);

  useEffect(() => {
    if (!live || tab !== 'inbox') return;
    let cancelled = false;
    setInboxFailed(false);
    api<InboxItem[]>(`/api/locations/${location.id}/inbox`).then(
      (items) => !cancelled && setInbox(items),
      () => !cancelled && setInboxFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [location.id, live, tab, attempt]);

  // Phone sub-screens get a history entry so the system back button closes them.
  const openSub = (key: string, value: string) => setParams({ tab, [key]: value }, { state: { sub: true } });
  const closeSub = () => (route.state?.sub ? navigate(-1) : setTab(tab));

  const inboxView = (
    <ReviewInbox
      locationId={location.id}
      items={inbox}
      failed={inboxFailed}
      openId={params.get('message')}
      onOpen={(id) => (id ? openSub('message', id) : closeSub())}
      onRetry={() => { setInbox(null); setAttempt((n) => n + 1); }}
      onShare={() => setTab('qr')}
      frame={mobile ? (content) => <Frame>{content}</Frame> : undefined}
    />
  );

  if (live && mobile && tab === 'inbox') return inboxView;
  if (live && mobile && tab === 'qr' && params.has('preview')) {
    return <MobileGuestPreview locationName={location.name} publicPath={summary.publicPath} onClose={closeSub} />;
  }

  const withPreview = (content: ReactNode, aside: ReactNode) =>
    mobile ? content : (
      <div className="[&>div>div:first-child]:flex-[2.4_1_560px]"><SplitLayout aside={aside}>{content}</SplitLayout></div>
    );

  if (!live) {
    return (
      <Frame>
        {tab === 'qr' ? withPreview(
          <ReviewShare
            summary={summary}
            location={location}
            appearance={appearance}
            shares={[]}
            locked
            lockReason={summary.reviewAccess && productAccessGateReason(summary.reviewAccess) === 'expired' ? 'expired' : 'inactive'}
            onPreview={() => undefined}
            onInbox={() => undefined}
          />,
          <ReviewGuestPreview locationName={location.name} locked />,
        ) : (
          <EmptyState
            icon={<Lock />}
            title="Your review page is locked"
            description="Choose a plan to unlock it."
            action={<Link to="/app/subscription" className="ui-btn ui-btn-primary">Choose a plan</Link>}
          />
        )}
      </Frame>
    );
  }

  return (
    <Frame
      live
      actions={tab === 'stats' && (
        <>
          <div hidden ref={qr}><QrCodePreview value={summary.publicUrl} appearance={appearance} /></div>
          <Button variant="secondary" onClick={() => downloadQrPng(qr.current, 'review-qr')}><Download aria-hidden /> Download QR</Button>
          <Button onClick={() => void copy()}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? 'Copied' : 'Copy review link'}</Button>
        </>
      )}
    >
      {tab === 'qr' && withPreview(
        <ReviewShare
          summary={summary}
          location={location}
          appearance={appearance}
          shares={whatsappSharesFromContrib(contrib)}
          onPreview={() => openSub('preview', '1')}
          onInbox={() => setTab('inbox')}
        />,
        <ReviewGuestPreview locationName={location.name} />,
      )}
      {tab === 'stats' && (
        <>
          {feedback}
          <ReviewAnalytics locationId={location.id} stats={summary.stats} onEditQuestions={() => setTab('settings')} />
        </>
      )}
      {tab === 'inbox' && inboxView}
      {tab === 'settings' && withPreview(
        <ReviewSettings settings={settings} />,
        <ReviewGuestPreview locationName={location.name} questions={settings.draft.reviewQuestions.filter((q) => q.trim())} />,
      )}
    </Frame>
  );
}
