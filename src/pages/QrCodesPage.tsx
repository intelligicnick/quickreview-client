import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Link as LinkIcon, MapPin, Printer, QrCode, Store } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { errorText, RowIcon, StateFrame } from '../components/marketplace/shared';
import { ActivationQr, type LocationQr } from '../components/qr/ActivationQr';
import { LinkStandeeForm } from '../components/qr/LinkStandeeForm';
import { Alert, Button, EmptyState, ErrorState, IconButton, ListRow, LoadingState, Panel, QRCard, useIsMobile } from '../components/ui';
import { api } from '../lib/api';
import { isMerchantProductLive } from '../lib/merchant-product-visibility';
import { productAccessGateReason } from '../lib/product-access';
import { loadWorkspaceSnapshot, type ProductAccess, type WorkspaceSnapshot } from '../lib/location-workspace';
import { useLocationContext, type LocationOption } from '../lib/location-context';
import { qrAppearanceFromContrib } from '../lib/plugins/contrib';
import { usePluginContrib } from '../lib/plugins/usePluginContrib';

const TITLE = 'QR codes and standees';

export function QrCodesPage() {
  const { selected, loading } = useLocationContext();
  return <LocationCodes key={selected?.id} selected={selected} loading={loading} />;
}

function gate(title: string, access: ProductAccess) {
  const reason = productAccessGateReason(access);
  return {
    unlocked: reason === 'live',
    lockReason: reason === 'expired' ? ('expired' as const) : ('inactive' as const),
    unlockLabel: reason === 'expired'
      ? `Renew your ${title} plan to unlock this QR code and link.`
      : `Select a ${title} plan to unlock this QR code and link.`,
  };
}

function LocationCodes({ selected, loading }: { selected: LocationOption | null; loading: boolean }) {
  const mobile = useIsMobile();
  const locationId = selected?.id;
  const qrAppearance = qrAppearanceFromContrib(usePluginContrib(selected?.businessId, 'qr.preview', locationId));
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [locationQrs, setLocationQrs] = useState<LocationQr[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [sheet, setSheet] = useState<'link' | 'activation' | null>(null);

  useEffect(() => {
    setSnapshot(null);
    setLocationQrs([]);
    setError(null);
    if (!locationId) return;
    let cancelled = false;
    Promise.all([loadWorkspaceSnapshot(locationId), api<LocationQr[]>(`/api/locations/${locationId}/qr-codes`)])
      .then(([data, qrs]) => {
        if (cancelled) return;
        setSnapshot(data);
        setLocationQrs(qrs);
        if (!data.review || !data.menu || !data.connect) setError('Some QR codes couldn’t load.');
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err, 'Could not load QR codes'));
      });
    return () => {
      cancelled = true;
    };
  }, [locationId, attempt]);

  async function refreshQrs() {
    try {
      setLocationQrs(await api<LocationQr[]>(`/api/locations/${locationId}/qr-codes`));
    } catch {
      setError('The standee was linked, but the list couldn’t refresh.');
    }
  }

  const { review, menu, connect } = snapshot ?? {};
  const billing = snapshot?.billing;
  const cards = [
    review && isMerchantProductLive(billing, 'quickReview') && { title: 'QuickReview', subtitle: 'Star ratings and Google reviews', publicUrl: review.publicUrl, publicPath: review.publicPath, manageHref: '/app/quickreview', manageLabel: 'Reviews and inbox', ...gate('QuickReview', review.reviewAccess) },
    menu && isMerchantProductLive(billing, 'quickMenu') && { title: 'QuickPick', subtitle: 'Catalogue and Quick Revisit', publicUrl: menu.publicUrl, publicPath: menu.publicPath, manageHref: '/app/quickcommerce', manageLabel: 'Edit catalogue', ...gate('QuickPick', menu.menuAccess) },
    connect && isMerchantProductLive(billing, 'quickConnect') && { title: 'QuickConnect', subtitle: 'Digital business card', publicUrl: connect.publicUrl, publicPath: connect.publicPath, manageHref: '/app/quickconnect', manageLabel: 'Edit card', ...gate('QuickConnect', connect.connectAccess) },
  ].filter((card) => !!card);
  const activation = locationQrs.find((row) => row.isMerchantDigital);
  const canPrint = Boolean(activation) || cards.some((card) => card.unlocked);
  const retry = () => setAttempt((n) => n + 1);
  const print = () => window.print();
  const sheetProps = (name: 'link' | 'activation') => ({ open: sheet === name, onClose: () => setSheet(null) });

  return (
    <div>
      <PageHeader
        title={TITLE}
        mobileTitle={TITLE}
        description={selected ? `Print-ready codes for ${selected.name}` : 'All public QR codes for your location in one place'}
        actions={snapshot && (
          <div className="flex flex-wrap gap-2 print:hidden">
            <Link to="/app/marketplace" className="ui-btn"><Store size={16} aria-hidden />Order standees</Link>
            {canPrint && <Button onClick={print}><Printer aria-hidden />Print or save as PDF</Button>}
          </div>
        )}
        mobileActions={canPrint && (
          <IconButton variant="ghost" aria-label="Print all or save as PDF" onClick={print}><Printer aria-hidden /></IconButton>
        )}
      />

      <div className="flex flex-col gap-3 md:mt-6 md:gap-6">
        {!selected ? (
          loading ? <StateFrame><LoadingState label="Loading QR codes" /></StateFrame> : (
            <EmptyState
              icon={<MapPin />}
              title="Select a location"
              description="Use the business switcher, or add a shop to get started."
              action={<Link to="/app/businesses" className="ui-btn ui-btn-primary">Add business</Link>}
            />
          )
        ) : !snapshot ? (
          <StateFrame>
            {error ? <ErrorState title="QR codes didn’t load" description={error} onRetry={retry} /> : <LoadingState label="Loading QR codes" />}
          </StateFrame>
        ) : (
          <>
            {error && (
              <Alert variant="error" className="print:hidden">
                <span className="flex flex-wrap items-center justify-between gap-x-3">
                  {error}
                  <button type="button" className="cursor-pointer font-semibold underline" onClick={retry}>Try again</button>
                </span>
              </Alert>
            )}
            {cards.length > 0 && (
              <div className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] md:gap-4 print:grid-cols-2">
                {cards.map((card) => <QRCard key={card.title} {...card} />)}
              </div>
            )}
            {mobile ? (
              <>
                <Panel flush className="print:hidden">
                  <ul role="list" className="ui-list">
                    <ListRow leading={<RowIcon><LinkIcon /></RowIcon>} title="Link a physical standee" subtitle="Type the code printed on it" onClick={() => setSheet('link')} />
                    {activation && <ListRow leading={<RowIcon><QrCode /></RowIcon>} title="Activation QR" subtitle={activation.code} onClick={() => setSheet('activation')} />}
                    <ListRow leading={<RowIcon><Store /></RowIcon>} title="Order standees and NFC cards" to="/app/marketplace" />
                  </ul>
                </Panel>
                <LinkStandeeForm locationId={selected.id} onLinked={refreshQrs} sheet={sheetProps('link')} />
                {activation && <ActivationQr qr={activation} appearance={qrAppearance} sheet={sheetProps('activation')} />}
              </>
            ) : (
              <div className="flex flex-wrap items-start gap-6">
                <LinkStandeeForm locationId={selected.id} onLinked={refreshQrs} />
                {activation && <ActivationQr qr={activation} appearance={qrAppearance} />}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
