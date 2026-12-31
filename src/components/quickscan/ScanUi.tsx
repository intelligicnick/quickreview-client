import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Ellipsis, EllipsisVertical } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Dialog, IconButton, useIsMobile } from '../ui';

export type MenuAction = { label: string; icon: ReactNode; onClick: () => void; danger?: boolean };

/** Overflow menu: a dropdown on desktop, a bottom sheet on phones. */
export function ScanMenu({ label, actions, bordered }: { label: string; actions: MenuAction[]; bordered?: boolean }) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
    root.current?.querySelector('button')?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open || mobile) return;
    root.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus({ preventScroll: true });
    const dismiss = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open, mobile]);

  const items = actions.map((a) => (
    <button key={a.label} type="button" role={mobile ? undefined : 'menuitem'}
      onClick={() => { close(); a.onClick(); }}
      className={cn('flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-[15px] font-medium md:min-h-9 md:gap-2.5 md:text-sm [&>svg]:size-5 md:[&>svg]:size-4',
        a.danger ? 'text-red-700 hover:bg-red-50' : 'text-ink hover:bg-paper')}>
      {a.icon}{a.label}
    </button>
  ));

  return (
    <div ref={root} className="relative flex shrink-0"
      onBlur={(e) => { if (!mobile && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => {
        if (!open || mobile) return;
        if (e.key === 'Escape') close();
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const list = [...(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
        const at = list.indexOf(document.activeElement as HTMLElement);
        list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
      }}>
      <IconButton variant={bordered ? 'secondary' : 'ghost'} aria-label={label} aria-haspopup={mobile ? 'dialog' : 'menu'}
        aria-expanded={open} onClick={() => setOpen(!open)}>
        {mobile ? <EllipsisVertical aria-hidden /> : <Ellipsis aria-hidden />}
      </IconButton>
      {mobile ? (
        <Dialog open={open} onClose={() => setOpen(false)} title={label}><div className="-mx-3 flex flex-col">{items}</div></Dialog>
      ) : open && (
        <div role="menu" aria-label={label}
          className="absolute top-full right-0 z-30 mt-1 w-60 rounded-xl border border-line bg-white p-1 shadow-(--shadow-menu-and-sheet)">
          {items}
        </div>
      )}
    </div>
  );
}

export function ToggleRow({ label, hint, checked, disabled, onChange }: {
  label: string; hint: string; checked: boolean; disabled?: boolean; onChange: (next: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block font-semibold text-ink">{label}</span>
        <span className="block text-[13px]/[19px] text-muted">{hint}</span>
      </label>
      <button id={id} type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className="grid shrink-0 place-items-center rounded-full disabled:opacity-50 max-md:-my-3 max-md:min-w-11">
        <span aria-hidden className={cn('block h-5 w-9 rounded-full p-0.5 transition-colors', checked ? 'bg-brand' : 'bg-(--color-toggle-off)')}>
          <span className={cn('block size-4 rounded-full bg-white motion-safe:transition-transform', checked && 'translate-x-4')} />
        </span>
      </button>
    </div>
  );
}

/** Warns before in-app links or a reload drop unsaved edits. */
export function useLeaveGuard(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    const guard = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || e.metaKey || e.ctrlKey) return;
      if (link.origin !== location.origin || link.pathname === location.pathname) return;
      if (!window.confirm('Leave without saving your changes?')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', guard, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guard, true);
    };
  }, [active]);
}
