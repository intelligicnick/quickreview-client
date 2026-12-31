import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Download, ExternalLink, Eye, Globe, Inbox, MapPin, MessageCircle, Printer, QrCode } from 'lucide-react';
import type { LocationOption } from '../../lib/location-context';
import type { QrAppearanceContrib, WhatsappShareContrib } from '../../lib/plugins/types';
import { QrCodePreview } from '../QrCodePreview';
import { Alert, Button, Dialog, ListRow, Panel, ResponsiveTable, StatusPill, useIsMobile } from '../ui';
import { downloadQrPng } from '../ui/QRCard';
import { caption, cardClass, textLink, type ReviewSummary } from './review-data';

export function useCopyLink(url: string) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = window.setTimeout(() => setState('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);
  return {
    copied: state === 'copied',
    copy: () =>
      Promise.resolve()
        .then(() => navigator.clipboard.writeText(url))
        .then(() => setState('copied'), () => setState('failed')),
    feedback: state === 'failed' && (
      <Alert variant="warning">
        Couldn’t copy automatically. Select and copy your review link: <span className="font-semibold select-all">{url}</span>
      </Alert>
    ),
  };
}

function IconTile({ children, neutral }: { children: ReactNode; neutral?: boolean }) {
  return (
    <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-lg [&>svg]:size-[18px] ${neutral ? 'bg-paper text-body' : 'bg-blue-50 text-brand-dark'}`}>
      {children}
    </span>
  );
}

function GoogleDetails({ summary, location }: { summary: ReviewSummary; location: LocationOption }) {
  return (
    <>
      <dl className="flex flex-wrap gap-x-10 gap-y-3 rounded-lg bg-paper px-4 py-3.5">
        {[['Business', location.businessName], ['Place ID', summary.googlePlaceId ?? 'Not connected']].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs/[17px] text-muted">{label}</dt>
            <dd className="text-sm/5 font-medium text-ink [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
      {!summary.googleReviewUrl && <p className={caption}>Guests can only send private messages until you connect your Google business.</p>}
      <div className="flex flex-wrap gap-2 max-md:[&>a]:min-h-12! max-md:[&>a]:flex-1">
        {summary.googleReviewUrl && (
          <a href={summary.googleReviewUrl} target="_blank" rel="noreferrer" className="ui-btn">
            <ExternalLink aria-hidden size={16} /> Test link
          </a>
        )}
        <Link to={`/app/businesses/${location.businessId}`} className="ui-btn">Change business</Link>
      </div>
    </>
  );
}

const GHOST_LINK = 'inline-flex min-h-9 items-center gap-2 rounded-lg border border-transparent px-3.5 text-sm font-semibold text-body transition-colors hover:bg-line/60';

export function ReviewShare({
  summary,
  location,
  appearance,
  shares,
  onPreview,
  onInbox,
}: {
  summary: ReviewSummary;
  location: LocationOption;
  appearance: QrAppearanceContrib | null;
  shares: WhatsappShareContrib[];
  onPreview: () => void;
  onInbox: () => void;
}) {
  const mobile = useIsMobile();
  const qr = useRef<HTMLDivElement>(null);
  const [details, setDetails] = useState(false);
  const { copied, copy, feedback } = useCopyLink(summary.publicUrl);
  const displayUrl = summary.publicUrl.replace(/^https?:\/\//, '');
  const download = () => downloadQrPng(qr.current, 'review-qr');
  const status = summary.googleReviewUrl
    ? <StatusPill variant="connected" dot={!mobile} />
    : <StatusPill variant="pending" label="Not connected" />;

  const qrCode = (
    <div ref={qr} className="shrink-0 self-center [&>div]:p-3.5">
      <QrCodePreview value={summary.publicUrl} size={mobile ? 180 : 188} label="Review QR code" appearance={appearance} />
    </div>
  );
  const large = mobile ? '' : 'min-h-11! px-4! text-[15px]!';
  const whatsapp = (
    <a href={`https://wa.me/?text=${encodeURIComponent(summary.publicUrl)}`} target="_blank" rel="noreferrer" className={`ui-btn ui-btn-primary ${mobile ? 'min-h-12!' : large}`}>
      <MessageCircle aria-hidden size={18} /> Share on WhatsApp
    </a>
  );
  const copyButton = (
    <Button variant="secondary" className={mobile ? 'flex-1' : `${large} [&>svg]:size-[18px]!`} onClick={() => void copy()}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? 'Copied' : 'Copy link'}
    </Button>
  );

  if (mobile) {
    return (
      <>
        <section className={`${cardClass} flex flex-col gap-4 p-4`}>
          {qrCode}
          <div className="text-center">
            <h2 className="text-lg/[26px] font-semibold">Share your review link</h2>
            <p className="text-sm/5 text-muted">{displayUrl}</p>
          </div>
          {whatsapp}
          <div className="flex gap-2">
            {copyButton}
            <Button variant="secondary" className="flex-1" onClick={onPreview}><Eye aria-hidden /> Preview</Button>
          </div>
          {feedback}
        </section>
        <div className="[&_li+li]:border-t [&_li+li]:border-line">
          <ResponsiveTable
            label="More options"
            mobileRows={
              <>
                {shares.map((share) => (
                  <ListRow key={share.href} leading={<IconTile neutral><MessageCircle /></IconTile>} title={share.label} onClick={() => window.open(share.href, '_blank', 'noopener,noreferrer')} />
                ))}
                <ListRow leading={<IconTile neutral><Download /></IconTile>} title="Download PNG" onClick={download} />
                <ListRow leading={<IconTile neutral><Printer /></IconTile>} title="Print standee" to="/app/marketplace" />
                <ListRow leading={<IconTile neutral><MapPin /></IconTile>} title="Google review link" subtitle={location.businessName} trailing={status} onClick={() => setDetails(true)} />
                <ListRow leading={<IconTile neutral><QrCode /></IconTile>} title="All QR codes" to="/app/qr" />
              </>
            }
          >
            {null}
          </ResponsiveTable>
        </div>
        <Dialog open={details} onClose={() => setDetails(false)} title="Google review link" description="Where guests post a public review">
          <div className="flex flex-col gap-4 pt-2"><GoogleDetails summary={summary} location={location} /></div>
        </Dialog>
      </>
    );
  }

  return (
    <>
      <section className={`${cardClass} flex flex-col gap-4 p-5`}>
        <div className="flex flex-wrap items-center gap-6">
          {qrCode}
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-lg/[26px] font-semibold">Share your review link</h2>
              <p className="text-muted">Send it on WhatsApp, or print the QR for tables, counters and bills.</p>
            </div>
            <input readOnly aria-label="Review link" value={displayUrl} onFocus={(e) => e.target.select()} className="field h-11 text-base! text-ellipsis" />
            <div className="flex flex-wrap items-center gap-2">{whatsapp}{copyButton}</div>
            {feedback}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1 border-t border-line pt-4">
          <Button variant="ghost" onClick={download}><Download aria-hidden /> Download PNG</Button>
          <Link to="/app/marketplace" className={GHOST_LINK}><Printer aria-hidden size={16} /> Print standee</Link>
          <a href={summary.publicPath} target="_blank" rel="noreferrer" className={GHOST_LINK}><ExternalLink aria-hidden size={16} /> Open guest page</a>
          {shares.map((share) => (
            <a key={share.href} href={share.href} target="_blank" rel="noreferrer" className={GHOST_LINK}><MessageCircle aria-hidden size={16} /> {share.label}</a>
          ))}
          <Link to="/app/qr" className={`ml-auto ${textLink}`}>All QR codes</Link>
        </div>
      </section>

      <section className={`${cardClass} flex flex-col gap-4 p-5`}>
        <div className="flex items-center gap-3">
          <IconTile><MapPin /></IconTile>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px]/[22px] font-semibold">Google review link</h2>
            <p className={caption}>Where guests post a public review</p>
          </div>
          {status}
        </div>
        <GoogleDetails summary={summary} location={location} />
      </section>

      <Panel flush title="What guests can do" subtitle={summary.googleReviewUrl ? 'Both options are offered at every rating, 1 to 5 stars' : 'Offered at every rating, 1 to 5 stars'}>
        <ul className="divide-y divide-line">
          {summary.googleReviewUrl && (
            <li className="flex items-center gap-3 px-5 py-3.5">
              <IconTile><Globe /></IconTile>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Post on Google</p>
                <p className={caption}>Guests can write their own, or start from an optional AI draft of their answers</p>
              </div>
            </li>
          )}
          <li className="flex items-center gap-3 px-5 py-3.5">
            <IconTile><Inbox /></IconTile>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Message you privately</p>
              <p className={caption}>Anonymous, straight to your inbox</p>
            </div>
            <button type="button" className={textLink} onClick={onInbox}>Open inbox</button>
          </li>
        </ul>
      </Panel>
    </>
  );
}
