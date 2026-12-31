import { useSyncExternalStore, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { Button } from './Button';
import { Dialog } from './Dialog';

const phone = window.matchMedia('(max-width: 767px)');
function subscribe(onChange: () => void) {
  phone.addEventListener('change', onChange);
  return () => phone.removeEventListener('change', onChange);
}
/** True below 768px. Use when mobile and desktop render different structure. */
export const useIsMobile = () => useSyncExternalStore(subscribe, () => phone.matches);

/** Edge-to-edge 56px phone header. Render it as the first child of the page root. */
export function MobileHeader({ title, subtitle, back, onBack, close, actions }: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Route for the back arrow. */
  back?: string;
  onBack?: () => void;
  /** Shows an X instead of an arrow. */
  close?: boolean;
  /** Ghost IconButtons. */
  actions?: ReactNode;
}) {
  const Icon = close ? X : ArrowLeft;
  const cls = 'grid size-11 shrink-0 place-items-center rounded-lg text-body hover:bg-paper';
  const label = close ? 'Close' : 'Back';
  return (
    <header className="mobile-header md:hidden">
      {back ? <Link to={back} aria-label={label} className={cls}><Icon size={20} aria-hidden /></Link>
        : onBack ? <button type="button" aria-label={label} className={cls} onClick={onBack}><Icon size={20} aria-hidden /></button>
        : <span className="w-2 shrink-0" />}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[17px]/[22px] font-semibold tracking-[-0.01em]">{title}</h1>
        {subtitle ? <p className="truncate text-xs/[17px] text-muted">{subtitle}</p> : null}
      </div>
      {actions}
    </header>
  );
}

/** Main actions fixed above the phone navigation. `hideNav` is for focused flows such as forms and detail pages. */
export function MobileActionBar({ children, hideNav, className }: { children: ReactNode; hideNav?: boolean; className?: string }) {
  return <div className={cn('mobile-actions md:hidden', className)} data-hide-nav={hideNav || undefined}>{children}</div>;
}

/** Main column with a side column (usually a guest preview) that drops below on narrow windows. */
export function SplitLayout({ children, aside, wide }: { children: ReactNode; aside?: ReactNode; wide?: boolean }) {
  return (
    <div className={cn('flex flex-wrap items-start', wide ? 'gap-5' : 'gap-4 md:gap-6')}>
      <div className={cn('flex min-w-0 flex-col', wide ? 'flex-[1_1_640px] gap-3 md:gap-5' : 'flex-[2_1_520px] gap-3 md:gap-6')}>{children}</div>
      {aside ? <div className={cn('flex min-w-0 flex-col gap-4 md:gap-6', wide ? 'flex-[1_1_312px] xl:grow-0' : 'flex-[1_1_300px]')}>{aside}</div> : null}
    </div>
  );
}

/** Card with an optional titled header row. `flush` removes body padding for lists and tables. */
export function Panel({ title, subtitle, action, flush, children, className }: {
  title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; flush?: boolean; children: ReactNode; className?: string;
}) {
  return (
    <section className={cn('min-w-0 overflow-hidden rounded-xl border border-line bg-white', className)}>
      {title ? (
        <div className={cn('flex items-center gap-3 px-4 py-3 md:px-5 md:py-4', flush ? 'border-b border-line' : 'pb-0 md:pb-0')}>
          <div className="min-w-0 flex-1">
            <h2 className="text-base/[23px] font-semibold">{title}</h2>
            {subtitle ? <p className="text-[13px]/[19px] text-muted">{subtitle}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      <div className={flush ? undefined : 'p-4 md:p-5'}>{children}</div>
    </section>
  );
}

export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Cancel', danger = true, busy, onConfirm, onClose }: {
  open: boolean; title: ReactNode; children: ReactNode; confirmLabel: string; cancelLabel?: string;
  danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title} busy={busy} footer={<>
      <Button variant="secondary" disabled={busy} onClick={onClose} data-autofocus>{cancelLabel}</Button>
      <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>{confirmLabel}</Button>
    </>}>{children}</Dialog>
  );
}
