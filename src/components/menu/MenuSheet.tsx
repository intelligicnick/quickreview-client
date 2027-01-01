import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn';

export type MenuPlacement = 'viewport' | 'panel';

/** Bottom sheet for the guest menu. `panel` keeps it inside the phone preview. */
export function MenuSheet({ title, subtitle, headerStart, onClose, placement = 'viewport', children, footer }: {
  title: ReactNode; subtitle?: ReactNode; headerStart?: ReactNode; onClose: () => void; placement?: MenuPlacement;
  children: ReactNode; footer?: ReactNode;
}) {
  const id = useId();
  const panel = placement === 'panel';
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    box.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const previous = root.style.overflow;
    if (!panel) root.style.overflow = 'hidden';
    return () => {
      if (!panel) root.style.overflow = previous;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [panel]);

  return (
    <div className={cn('inset-0 flex items-end justify-center bg-ink/45', panel ? 'absolute z-30' : 'fixed z-50 sm:items-center sm:p-4')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
        if (e.key !== 'Tab' || !box.current) return;
        const nodes = [...box.current.querySelectorAll<HTMLElement>('button:enabled, input:enabled, textarea:enabled, a[href], [tabindex="0"]')];
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }}>
      <div aria-hidden className="absolute inset-0" onClick={onClose} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id}
        className={cn('relative flex w-full flex-col overflow-hidden rounded-t-[16px] bg-white text-left text-ink shadow-(--shadow-menu-and-sheet) outline-none!',
          panel ? 'max-h-[88%] text-sm' : 'max-h-[88dvh] max-w-lg pb-[env(safe-area-inset-bottom)] text-[15px]/[22px] sm:rounded-[16px]')}>
        <div className="flex shrink-0 items-center gap-2 border-b border-line py-1.5 pr-1.5 pl-4">
          {headerStart}
          <div className="min-w-0 flex-1">
            <h2 id={id} className="text-base/[23px] font-semibold [overflow-wrap:anywhere]">{title}</h2>
            {subtitle ? <p className="truncate text-[13px]/[18px] text-muted">{subtitle}</p> : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={cn('grid shrink-0 cursor-pointer place-items-center rounded-lg text-body hover:bg-paper', panel ? 'size-9' : 'size-11')}>
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <div className="shrink-0 border-t border-line px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}
