import { Check, Copy, Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, IconButton } from '../ui';
import { downloadQrPng } from '../ui/QRCard';
import { QrCodePreview } from '../QrCodePreview';
import type { Hub } from './connect';

export function useCardShare(hub: Hub | null, preferNative: boolean) {
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [dialog, setDialog] = useState<'qr' | 'share' | null>(null);

  useEffect(() => {
    if (copy !== 'copied') return;
    const timer = window.setTimeout(() => setCopy('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [copy]);

  async function copyLink() {
    if (!hub) return;
    try {
      await navigator.clipboard.writeText(hub.publicUrl);
      setCopy('copied');
    } catch {
      setCopy('failed');
      setDialog((open) => open ?? 'share');
    }
  }

  async function share() {
    if (!hub) return;
    if (preferNative && navigator.share) {
      try {
        await navigator.share({ title: hub.profile.displayName, url: hub.publicUrl });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    setDialog('share');
  }

  return {
    copied: copy === 'copied',
    failed: copy === 'failed',
    copyLink: () => void copyLink(),
    share: () => void share(),
    dialog,
    showQr: () => setDialog('qr'),
    close: () => { setDialog(null); setCopy('idle'); },
  };
}

export type CardShare = ReturnType<typeof useCardShare>;

export function CopyIconButton({ share, className }: { share: CardShare; className?: string }) {
  return (
    <IconButton variant="ghost" aria-label={share.copied ? 'Link copied' : 'Copy card link'} onClick={share.copyLink} className={className}>
      {share.copied ? <Check aria-hidden className="text-green-700" /> : <Copy aria-hidden />}
    </IconButton>
  );
}

export function CopyButton({ share, variant = 'secondary' }: { share: CardShare; variant?: 'primary' | 'secondary' }) {
  return (
    <Button variant={variant} onClick={share.copyLink}>
      {share.copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {share.copied ? 'Copied' : 'Copy link'}
    </Button>
  );
}

export function CardQr({ hub }: { hub: Hub }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg bg-paper p-5">
      <div ref={ref}><QrCodePreview value={hub.publicUrl} size={180} label="QR code for your card" /></div>
      <Button variant="secondary" onClick={() => downloadQrPng(ref.current, `${hub.slug}-qr`)}>
        <Download aria-hidden />Download QR
      </Button>
    </div>
  );
}

export function ShareDialog({ hub, share, unlocked }: { hub: Hub; share: CardShare; unlocked: boolean }) {
  return (
    <Dialog
      open={Boolean(share.dialog)}
      onClose={share.close}
      title={share.dialog === 'qr' ? 'Your card QR code' : 'Share your card'}
      description={share.dialog === 'qr' ? 'Customers scan this to open your card.' : 'Copy this link and send it to your customers.'}
      footer={<CopyButton share={share} variant="primary" />}
    >
      <div className="flex flex-col gap-3 pt-1">
        {unlocked && <CardQr hub={hub} />}
        <p className="rounded-lg border border-line px-3 py-2.5 text-sm text-ink select-all [overflow-wrap:anywhere]">{hub.publicUrl}</p>
        {share.failed && <Alert variant="error">Couldn’t copy. Select the link above to copy it.</Alert>}
      </div>
    </Dialog>
  );
}
