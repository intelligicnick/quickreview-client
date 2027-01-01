import { ChevronDown, CreditCard, LogOut, Settings } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { postSignOutPath, useAuth } from '../lib/auth';
import { initialsFromName } from '../lib/initials';
import { useLocationContext } from '../lib/location-context';

const row = 'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm font-medium text-ink hover:bg-paper focus-visible:bg-paper md:min-h-10';

export function AppAccountMenu({ compact = false }: { compact?: boolean }) {
  const { user, signOut } = useAuth();
  const { selected } = useLocationContext();
  const navigate = useNavigate();
  const { key: routeKey } = useLocation();
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => { setOpen(false); }, [routeKey]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function onArrow(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!open || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-account-item]'));
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === 'ArrowDown' ? (at + 1) % items.length : (at <= 0 ? items.length : at) - 1;
    event.preventDefault();
    items[next]?.focus();
  }

  async function logout() {
    await signOut();
    navigate(postSignOutPath(), { replace: true });
  }

  if (!user) return null;
  const name = user.name || user.email;
  const avatar = (
    <span aria-hidden className="grid size-[30px] shrink-0 place-items-center rounded-full bg-blue-50 text-[11px] font-semibold text-brand-dark">
      {initialsFromName(name)}
    </span>
  );

  return (
    <div
      className="relative shrink-0"
      ref={rootRef}
      onKeyDown={onArrow}
      onBlur={(event) => {
        // Safari doesn't focus clicked links, so a null target is left to the outside-pointer handler.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Account menu for ${name}`}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className="flex min-h-11 min-w-11 max-w-[14rem] items-center justify-center gap-2 rounded-lg px-1.5 text-left hover:bg-paper aria-expanded:bg-paper md:min-h-10"
      >
        {avatar}
        {!compact && <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{name}</span>}
        {!compact && <ChevronDown size={16} className="shrink-0 text-muted" aria-hidden />}
      </button>
      {open ? (
        <div
          id={menuId}
          className="absolute right-0 z-50 mt-2 flex w-[300px] max-w-[90vw] flex-col gap-0.5 rounded-xl border border-line bg-white p-2 shadow-[var(--shadow-menu-and-sheet)]"
        >
          <div className="flex min-h-10 items-center gap-2.5 px-2.5 py-1.5">
            {avatar}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{name}</p>
              <p className="truncate text-xs text-muted">{selected?.businessName || user.email}</p>
            </div>
          </div>
          <div className="h-px bg-line" />
          <Link data-account-item to="/app/settings" className={row} onClick={() => setOpen(false)}>
            <Settings size={16} className="shrink-0 text-muted" aria-hidden />
            Settings
          </Link>
          <Link data-account-item to="/app/subscription" className={row} onClick={() => setOpen(false)}>
            <CreditCard size={16} className="shrink-0 text-muted" aria-hidden />
            Plans &amp; billing
          </Link>
          <div className="h-px bg-line" />
          <button data-account-item type="button" className={row} onClick={() => void logout()}>
            <LogOut size={16} className="shrink-0 text-muted" aria-hidden />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
