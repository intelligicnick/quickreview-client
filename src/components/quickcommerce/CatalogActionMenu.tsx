import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Ellipsis, EllipsisVertical } from 'lucide-react';
import { cn } from '../../lib/cn';
import { IconButton, useIsMobile } from '../ui';
import { CatalogDialog } from './CatalogDialog';

export type CatalogMenuAction = {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
};

type Props = {
  actions: CatalogMenuAction[];
  ariaLabel: string;
  /** Title of the phone bottom sheet. */
  title?: string;
  className?: string;
};

export function CatalogActionMenu({ actions, ariaLabel, title = 'Actions', className }: Props) {
  const mobile = useIsMobile();
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const focusTrigger = () => root.current?.querySelector('button')?.focus({ preventScroll: true });

  useEffect(() => {
    if (!position || mobile) return;
    menu.current?.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return;
      setPosition(null);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [position, mobile]);

  function onKeyDown(event: KeyboardEvent) {
    if (!position || mobile) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setPosition(null);
      focusTrigger();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const items = [...(menu.current?.querySelectorAll<HTMLButtonElement>('button:enabled') ?? [])];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    }
  }

  const items = actions.map((action) => (
    <button
      key={action.label}
      type="button"
      role={mobile ? undefined : 'menuitem'}
      disabled={action.disabled}
      className={cn(
        'flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[15px] font-medium disabled:opacity-50 md:min-h-9 md:text-sm [&>svg]:size-5 md:[&>svg]:size-4',
        action.danger ? 'text-red-700 enabled:hover:bg-red-50' : 'text-ink enabled:hover:bg-paper',
      )}
      onClick={() => {
        setPosition(null);
        focusTrigger();
        action.onClick();
      }}
    >
      {action.icon}
      {action.label}
    </button>
  ));

  return (
    <div
      ref={root}
      className="flex shrink-0"
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        if (!mobile && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setPosition(null);
      }}
    >
      <IconButton
        variant={mobile ? 'ghost' : 'secondary'}
        className={className}
        aria-label={ariaLabel}
        aria-haspopup={mobile ? 'dialog' : 'menu'}
        aria-expanded={Boolean(position)}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const height = Math.min(actions.length * 36 + 10, window.innerHeight - 16);
          const top = rect.bottom + height + 8 < window.innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - height - 4);
          setPosition(position ? null : { top, left: Math.max(8, Math.min(window.innerWidth - 240, rect.right - 232)) });
        }}
      >
        {mobile ? <EllipsisVertical aria-hidden /> : <Ellipsis aria-hidden />}
      </IconButton>
      {position && (mobile ? (
        <CatalogDialog sheet title={title} onClose={() => setPosition(null)}>
          <div className="-mx-3 flex flex-col">{items}</div>
        </CatalogDialog>
      ) : (
        <div ref={menu} role="menu" aria-label={ariaLabel} style={position}
          className="fixed z-[60] max-h-[calc(100dvh-16px)] w-[232px] overflow-y-auto rounded-xl border border-line bg-white p-1 whitespace-normal shadow-(--shadow-menu-and-sheet)">
          {items}
        </div>
      ))}
    </div>
  );
}
