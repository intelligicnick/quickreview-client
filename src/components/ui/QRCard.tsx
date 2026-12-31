import { Check, Copy, Download, ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LockedQrGate } from '../LockedQrGate';
import { QrCodePreview } from '../QrCodePreview';
import { Alert } from './Alert';
import { IconButton } from './IconButton';
import { StatusPill } from './StatusPill';
import { Button } from './Button';

export type QRCardProps = {
  title: string;
  subtitle: string;
  publicUrl: string;
  publicPath: string;
  unlocked: boolean;
  manageHref: string;
  manageLabel?: string;
  lockReason?: 'expired' | 'inactive';
  unlockLabel?: string;
};

export function downloadQrPng(container: HTMLElement | null, filename: string) {
  const svg = container?.querySelector('svg');
  if (!svg) return;
  const serialized = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  const svgUrl = URL.createObjectURL(new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' }));
  img.onload = () => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${filename}.png`;
      anchor.click();
      URL.revokeObjectURL(url);
    });
    URL.revokeObjectURL(svgUrl);
  };
  img.src = svgUrl;
}

export function QRCard({
  title,
  subtitle,
  publicUrl,
  publicPath,
  unlocked,
  manageHref,
  manageLabel = 'Manage',
  lockReason,
  unlockLabel,
}: QRCardProps) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement>(null);
  const safeFilename = title.toLowerCase().replace(/\s+/g, '-');
  const displayUrl = publicUrl.replace(/^https?:\/\//, '');

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyLink() {
    if (!unlocked) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopyFailed(false);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  return (
    <article className={`flex min-w-0 flex-1 break-inside-avoid flex-col gap-3 rounded-xl border border-line bg-white p-3.5 md:gap-4 md:p-5 ${unlocked ? '' : 'print:hidden'}`}>
      <div className={`flex items-start gap-3 md:flex-col md:items-stretch md:gap-4 ${unlocked ? 'md:flex-1' : ''}`}>
        <div className="flex min-w-0 flex-1 items-start gap-3 md:flex-none">
          <div className="flex min-w-0 flex-1 flex-col">
            <h2 className="text-base/[23px] font-semibold text-ink">{title}</h2>
            <p className="text-[13px]/[19px] text-muted">{subtitle}</p>
          </div>
          {unlocked ? (
            <StatusPill variant="active" label="Active" className="max-md:hidden" />
          ) : (
            <StatusPill variant={lockReason === 'expired' ? 'expired' : 'neutral'} label={lockReason === 'expired' ? 'Expired' : 'Locked'} />
          )}
        </div>

        {unlocked && (
          <div
            ref={qrWrapRef}
            className="order-first flex shrink-0 items-center justify-center max-md:[&_[role=img]]:border-0 max-md:[&_[role=img]]:p-0 max-md:[&_img]:size-3.5 max-md:[&_svg]:size-[76px] md:order-none md:flex-1 md:rounded-lg md:bg-paper md:p-5 md:[&_[role=img]]:p-3.5 print:bg-white print:[&_svg]:size-[148px]"
          >
            <QrCodePreview value={publicUrl} size={148} label={`${title} QR code`} />
          </div>
        )}
      </div>

      {unlocked ? (
        <>
          <div className="hidden h-10 items-center gap-1 rounded-lg border border-[var(--color-control-border,#D0D5DD)] pr-0.5 pl-3 md:flex print:hidden">
            <span title={publicUrl} className="min-w-0 flex-1 truncate text-sm text-ink select-all">{displayUrl}</span>
            <IconButton variant="ghost" aria-label={copied ? 'Link copied' : `Copy ${title} link`} onClick={() => void copyLink()}>
              {copied ? <Check aria-hidden className="text-green-700" /> : <Copy aria-hidden />}
            </IconButton>
          </div>
          <span role="status" className="sr-only">{copied ? 'Link copied' : ''}</span>
          {copyFailed && (
            <Alert variant="error" className="print:hidden">
              Couldn’t copy. Select the link to copy it: <span className="font-semibold select-all">{publicUrl}</span>
            </Alert>
          )}
          <div className="flex items-center gap-2 print:hidden">
            <Button variant="secondary" className="min-w-0 flex-1 whitespace-nowrap max-md:px-2!" onClick={() => downloadQrPng(qrWrapRef.current, safeFilename)}>
              <Download aria-hidden />
              <span>Download<span className="max-md:sr-only"> PNG</span></span>
            </Button>
            <Button variant="secondary" className="min-w-0 flex-1 whitespace-nowrap max-md:px-2! md:hidden" onClick={() => void copyLink()}>
              {copied ? <Check aria-hidden className="text-green-700" /> : <Copy aria-hidden />}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            <a
              href={publicPath}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${title} page`}
              title="Open page"
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg border border-[var(--color-control-border,#D0D5DD)] bg-white text-body transition-colors hover:bg-paper md:size-9"
            >
              <ExternalLink aria-hidden className="size-5 md:size-4" />
            </a>
          </div>
        </>
      ) : (
        <LockedQrGate embedded className="md:min-h-64 md:flex-1" reason={lockReason} unlockLabel={unlockLabel} />
      )}

      <Link
        to={manageHref}
        className="hidden self-start text-sm font-semibold text-brand hover:text-brand-dark hover:underline md:block print:hidden"
      >
        {manageLabel}
      </Link>
    </article>
  );
}
