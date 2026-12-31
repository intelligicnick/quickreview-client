import { ChevronDown, Download, Facebook, Instagram, MessageCircle, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ExportAspect } from '../../lib/design-export';
import { Button, Dialog, IconButton, ListRow } from '../ui';
import type { AspectOption } from './options';

export type ShareTarget = 'Instagram' | 'Facebook' | undefined;

type Props = {
  disabled: boolean;
  options: AspectOption[];
  onDownload: (ratio: ExportAspect) => void;
  onShare: (target?: ShareTarget) => void;
};

const social = (disabled: boolean, onShare: Props['onShare'], className?: string) => (
  <>
    <IconButton aria-label="Share to Instagram" className={className} disabled={disabled} onClick={() => onShare('Instagram')}><Instagram aria-hidden /></IconButton>
    <IconButton aria-label="Share to Facebook" className={className} disabled={disabled} onClick={() => onShare('Facebook')}><Facebook aria-hidden /></IconButton>
  </>
);

export function DesktopExport({ disabled, options, onDownload, onShare, onWhatsApp }: Props & { onWhatsApp: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    const close = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
        const i = items.indexOf(document.activeElement as HTMLElement);
        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div ref={ref} className="relative flex flex-1"
        onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
        <Button variant="secondary" className="flex-1 px-2.5! whitespace-nowrap" disabled={disabled}
          aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Download aria-hidden />Download<ChevronDown aria-hidden />
        </Button>
        {open && (
          <div role="menu" aria-label="Download as" className="absolute bottom-full left-0 z-20 mb-1.5 w-64 rounded-xl border border-line bg-white p-1 shadow-(--shadow-menu-and-sheet)">
            {options.map((o) => (
              <button key={o.id} type="button" role="menuitem" onClick={() => { setOpen(false); ref.current?.querySelector('button')?.focus(); onDownload(o.id); }}
                className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left hover:bg-paper focus-visible:bg-paper focus-visible:-outline-offset-2">
                <span className="block font-medium text-ink">{o.label}</span>
                <span className="block text-xs/[17px] text-muted">{o.channel}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <Button variant="secondary" className="flex-1 px-2.5! whitespace-nowrap" onClick={onWhatsApp}><MessageCircle aria-hidden />WhatsApp</Button>
      <div className="flex gap-2">
        <IconButton aria-label="More ways to share" disabled={disabled} onClick={() => onShare()}><Share2 aria-hidden /></IconButton>
        {social(disabled, onShare)}
      </div>
    </div>
  );
}

export function MobileExport({ disabled, options, onDownload, onShare }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <Button variant="secondary" className="min-w-0 flex-1 px-2!" disabled={disabled} onClick={() => setOpen(true)}>
        <Download aria-hidden />Download
      </Button>
      {social(disabled, onShare, 'size-12')}
      <IconButton aria-label="More ways to share" className="size-12" disabled={disabled} onClick={() => onShare()}><Share2 aria-hidden /></IconButton>
      <Dialog open={open} onClose={() => setOpen(false)} title="Download as">
        <ul className="divide-y divide-line -mx-4">
          {options.map((o) => (
            <ListRow key={o.id} title={o.label} subtitle={o.channel} leading={<Download size={20} aria-hidden className="text-body" />}
              onClick={() => { setOpen(false); onDownload(o.id); }} />
          ))}
        </ul>
      </Dialog>
    </div>
  );
}
