import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, Download, ExternalLink, Link2, QrCode } from 'lucide-react';
import { Link } from 'react-router-dom';
import { QrCodePreview } from '../QrCodePreview';
import { Alert, Button, EmptyState, Field, ListRow, MobileActionBar, Panel, useIsMobile } from '../ui';
import { downloadQrPng } from '../ui/QRCard';

const quietLink = 'inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold text-body hover:bg-line/60';
const rowIcon = (icon: ReactNode) => (
  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-paper text-body [&>svg]:size-[18px]">{icon}</span>
);

export function RevisitOverview({ publicUrl, publicPath, enabled, onOpenSettings }: {
  publicUrl: string;
  publicPath: string;
  enabled: boolean;
  onOpenSettings: () => void;
}) {
  const mobile = useIsMobile();
  const qrRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const displayUrl = publicUrl.replace(/^https?:\/\//, '');
  const shared = publicPath.startsWith('/go/');

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!enabled) {
    return (
      <EmptyState
        icon={<QrCode />}
        title="Quick Revisit is off"
        description="Turn it on in Settings so guests can scan your QR and count their visits."
        action={<Button onClick={onOpenSettings}>Turn on in Settings</Button>}
      />
    );
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopyFailed(false);
      setCopied(true);
    } catch {
      setCopyFailed(true);
    }
  }
  const download = () => downloadQrPng(qrRef.current, 'quick-revisit');
  const copyButton = (
    <Button onClick={() => void copy()} className={mobile ? undefined : 'min-h-11! px-4! text-[15px]! [&>svg]:size-[18px]!'}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? 'Copied' : 'Copy link'}
    </Button>
  );
  const feedback = (
    <>
      <span role="status" className="sr-only">{copied ? 'Link copied' : ''}</span>
      {copyFailed && <Alert variant="error">Couldn’t copy. Select the link to copy it: <span className="font-semibold select-all">{publicUrl}</span></Alert>}
    </>
  );
  const qr = (
    <div ref={qrRef} className="shrink-0 [&>div]:p-3.5">
      <QrCodePreview value={publicUrl} size={mobile ? 170 : 188} label="Quick Revisit QR code" />
    </div>
  );

  if (mobile) {
    return (
      <>
        <Panel>
          <div className="flex flex-col items-center gap-4 text-center">
            {qr}
            <div className="min-w-0">
              <h2 className="text-base/[23px] font-semibold">{shared ? 'Same QR as your menu' : 'Your Quick Revisit QR'}</h2>
              <p className="text-sm/5 text-muted">{displayUrl}</p>
            </div>
          </div>
        </Panel>
        {feedback}
        <Panel flush>
          <ul className="divide-y divide-line">
            <ListRow leading={rowIcon(<Download />)} title="Download QR" onClick={download} />
            <ListRow leading={rowIcon(<Link2 />)} title="Link a physical standee" to="/app/qr" />
          </ul>
        </Panel>
        <MobileActionBar hideNav>{copyButton}</MobileActionBar>
      </>
    );
  }

  return (
    <Panel>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-6">
          {qr}
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
            <div>
              <h2 className="text-lg/[26px] font-semibold">Share your Quick Revisit QR</h2>
              <p className="mt-0.5 text-muted">
                {shared ? 'It’s the same QR as your QuickPick menu, so one code does both.' : 'Guests scan this code to count a visit.'}
              </p>
            </div>
            <Field label="Quick Revisit link" hideLabel readOnly value={displayUrl} inputClassName="min-h-11! text-base!"
              onFocus={(e) => e.target.select()} />
            <div className="flex flex-wrap gap-2">
              {copyButton}
              <Button variant="secondary" onClick={download} className="min-h-11! px-4! text-[15px]! [&>svg]:size-[18px]!">
                <Download aria-hidden />
                Download QR
              </Button>
            </div>
            {feedback}
          </div>
        </div>
        <div className="flex flex-wrap gap-1 border-t border-line pt-4">
          <a href={publicPath} target="_blank" rel="noreferrer" className={quietLink}>
            <ExternalLink size={16} aria-hidden /> Open guest page
          </a>
          <Link to="/app/qr" className={quietLink}>
            <Link2 size={16} aria-hidden /> Link a physical standee
          </Link>
        </div>
      </div>
    </Panel>
  );
}
