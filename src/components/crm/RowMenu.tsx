import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import { IconButton } from '../ui';

export type MenuItem = { label: string; icon: ReactNode; onSelect?: () => void; href?: string; external?: boolean };

const itemClass = 'flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm font-medium whitespace-nowrap text-body hover:bg-paper focus-visible:-outline-offset-2 [&>svg]:size-4 [&>svg]:text-muted';

/** Overflow menu. Uses the top layer so scrolling tables cannot clip it. */
export function RowMenu({ label, items, ghost }: { label: string; items: MenuItem[]; ghost?: boolean }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const el = menu.current;
    if (!open || !el || !anchor.current) return;
    el.showPopover();
    const r = anchor.current.getBoundingClientRect();
    const below = r.bottom + 4 + el.offsetHeight <= innerHeight;
    el.style.top = `${below ? r.bottom + 4 : Math.max(8, r.top - 4 - el.offsetHeight)}px`;
    el.style.left = `${Math.max(8, r.right - el.offsetWidth)}px`;
    el.querySelector<HTMLElement>('[role=menuitem]')?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const outside = (e: PointerEvent) => {
      if (!anchor.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  function close() {
    anchor.current?.querySelector('button')?.focus({ preventScroll: true });
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') { close(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const all = [...(menu.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
  }

  return (
    <span ref={anchor} className="inline-flex">
      <IconButton aria-label={label} aria-haspopup="menu" aria-expanded={open} variant={ghost ? 'ghost' : 'secondary'} onClick={() => setOpen(!open)}>
        <Ellipsis aria-hidden />
      </IconButton>
      {open && (
        <div ref={menu} popover="manual" role="menu" aria-label={label} onKeyDown={onKeyDown}
          className="fixed inset-auto m-0 flex w-[200px] flex-col rounded-xl border border-line bg-white p-1.5 shadow-(--shadow-menu-and-sheet)">
          {items.map((item) => {
            const select = () => { close(); item.onSelect?.(); };
            return item.href ? (
              <a key={item.label} role="menuitem" href={item.href} onClick={select} className={itemClass}
                {...(item.external ? { target: '_blank', rel: 'noreferrer' } : {})}>{item.icon}{item.label}</a>
            ) : (
              <button key={item.label} type="button" role="menuitem" onClick={select} className={itemClass}>{item.icon}{item.label}</button>
            );
          })}
        </div>
      )}
    </span>
  );
}
