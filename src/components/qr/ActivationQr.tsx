import { Download } from 'lucide-react';
import { useRef } from 'react';
import type { QrAppearanceOptions } from '../QrBrandedCode';
import { QrCodePreview } from '../QrCodePreview';
import { Button, Dialog, IconButton } from '../ui';
import { downloadQrPng } from '../ui/QRCard';

export type LocationQr = { code: string; claimUrl: string; targetUrl: string | null; isMerchantDigital: boolean };

const TITLE = 'Your activation QR';
const HINT = 'Created when you turned on QuickReview';

/** Owners can re-point this code, so read the destination from its live target. */
function destination(targetUrl: string | null) {
  const path = targetUrl ? new URL(targetUrl, location.origin).pathname : '';
  if (path.startsWith('/r/')) return 'Opens your review page';
  if (path.startsWith('/go/') || path.startsWith('/menu/')) return 'Opens your catalogue';
  if (path.startsWith('/quick-revisit/')) return 'Opens your Quick Revisit page';
  if (path.startsWith('/c/')) return 'Opens your business card';
  return 'Opens the page linked to this code';
}

export function ActivationQr({ qr, appearance, sheet }: {
  qr: LocationQr;
  appearance: QrAppearanceOptions | null;
  sheet?: { open: boolean; onClose: () => void };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const value = qr.targetUrl ?? qr.claimUrl;
  const download = () => downloadQrPng(ref.current, `activation-qr-${qr.code.toLowerCase()}`);
  const preview = (size: number) => (
    <div ref={ref} className="shrink-0 [&_[role=img]]:border-0 [&_[role=img]]:p-0 print:[&_img]:size-6 print:[&_svg]:size-[148px]">
      <QrCodePreview value={value} size={size} label={`Activation QR code ${qr.code}`} appearance={appearance} />
    </div>
  );

  if (sheet) {
    return (
      <>
        <div className="hidden print:block">
          <p className="mb-2 font-semibold">{TITLE} {qr.code}</p>
          <QrCodePreview value={value} size={148} label={`Activation QR code ${qr.code}`} appearance={appearance} />
        </div>
        <Dialog
          open={sheet.open}
          onClose={sheet.onClose}
          title={TITLE}
          description={HINT}
          footer={<Button onClick={download}><Download aria-hidden />Download PNG</Button>}
        >
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            {preview(200)}
            <div>
              <p className="font-semibold text-ink">{qr.code}</p>
              <p className="text-[13px]/[19px] text-muted">{destination(qr.targetUrl)}</p>
              <p className="text-[13px]/[19px] break-all text-muted select-all">{qr.claimUrl}</p>
            </div>
          </div>
        </Dialog>
      </>
    );
  }

  return (
    <section className="flex min-w-0 flex-[1_1_320px] break-inside-avoid flex-col gap-4 rounded-xl border border-line bg-white p-5">
      <div>
        <h2 className="text-base/[23px] font-semibold">{TITLE}</h2>
        <p className="text-[13px]/[19px] text-muted">{HINT}</p>
      </div>
      <div className="flex items-center gap-3">
        {preview(72)}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{qr.code}</p>
          <p className="text-[13px]/[19px] text-muted">{destination(qr.targetUrl)}</p>
          <p title={qr.claimUrl} className="truncate text-[13px]/[19px] text-muted select-all">{qr.claimUrl.replace(/^https?:\/\//, '')}</p>
        </div>
        <IconButton aria-label="Download activation QR" className="print:hidden" onClick={download}>
          <Download aria-hidden />
        </IconButton>
      </div>
    </section>
  );
}
