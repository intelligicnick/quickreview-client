import { ArrowLeft, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { IconButton } from './IconButton';

type Props = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /**
   * `center`: 440px dialog, bottom sheet on phones. For confirmations and pickers.
   * `side`: right-hand panel, full screen on phones. For forms and details.
   */
  variant?: 'center' | 'side';
  /** Blocks dismissal, e.g. while saving. */
  busy?: boolean;
};

let openCount = 0;
let previousOverflow = '';

function lockScroll() {
  const root = document.documentElement;
  if (openCount++ === 0) {
    previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
  }
  return () => {
    if (--openCount === 0) root.style.overflow = previousOverflow;
  };
}

/** Native modal rendered in place so it inherits the merchant theme. Mark initial focus with `data-autofocus`. */
export function Dialog({ open, onClose, title, description, children, footer, variant = 'center', busy = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const id = useId();
  const side = variant === 'side';
  const latest = useRef({ onClose, busy });
  useEffect(() => {
    latest.current = { onClose, busy };
  });

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    const unlock = lockScroll();

    // Browsers may force-close after repeated Escape presses; keep React state in step.
    const onNativeClose = () => {
      if (dialog.open) return;
      if (latest.current.busy) dialog.showModal();
      else latest.current.onClose();
    };
    dialog.addEventListener('close', onNativeClose);

    return () => {
      dialog.removeEventListener('close', onNativeClose);
      dialog.close();
      unlock();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  const dismiss = () => {
    if (!busy) onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      aria-busy={busy || undefined}
      onCancel={(event) => {
        // File inputs also fire `cancel`, which React bubbles up.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === event.currentTarget) dismiss();
        pressedBackdrop.current = false;
      }}
      className={cn(
        'fixed m-0 flex w-full max-w-none flex-col overflow-hidden bg-white p-0 text-left text-ink',
        'shadow-[var(--shadow-menu-and-sheet,0_12px_28px_rgb(16_24_40/16%))] backdrop:bg-ink/45',
        side
          ? 'inset-0 h-dvh max-h-none max-md:pt-[env(safe-area-inset-top)] md:left-auto md:w-[min(560px,100%)]'
          : 'inset-x-0 top-auto bottom-0 max-h-[90dvh] rounded-t-[16px] md:inset-0 md:m-auto md:h-fit md:w-[440px] md:rounded-xl md:border md:border-line',
      )}
    >
      {!side && <span aria-hidden className="mt-2 h-1 w-9 shrink-0 self-center rounded-full bg-[var(--color-control-border,#D0D5DD)] md:hidden" />}
      <header
        className={cn(
          'flex shrink-0 items-center gap-3',
          side
            ? 'min-h-14 border-b border-line px-2 py-1.5 md:py-4 md:pr-4 md:pl-6'
            : 'pr-2 pl-4 md:items-start md:pt-5 md:pr-3 md:pl-5',
        )}
      >
        <div className={cn('min-w-0 flex-1 [overflow-wrap:anywhere]', !side && 'md:pt-1.5')}>
          <h2 id={`${id}-title`} className={cn('text-[17px]/[25px] font-semibold', !side && 'md:text-base/[23px]')}>{title}</h2>
          {description ? <p id={`${id}-description`} className="text-[13px]/[19px] text-muted">{description}</p> : null}
        </div>
        <IconButton variant="ghost" aria-label="Close" disabled={busy} onClick={dismiss} className={side ? 'max-md:order-first' : undefined}>
          {side && <ArrowLeft aria-hidden className="md:hidden" />}
          <X aria-hidden className={side ? 'max-md:hidden' : undefined} />
        </IconButton>
      </header>
      <div
        className={cn(
          'min-h-0 overflow-y-auto overscroll-contain text-[15px]/[22px] md:text-sm',
          side ? 'flex-1 p-4 md:p-6' : 'px-4 pt-1 text-body md:px-5',
          !footer && (side ? 'max-md:pb-[calc(16px+env(safe-area-inset-bottom))]' : 'pb-[calc(16px+env(safe-area-inset-bottom))] md:pb-5'),
          Boolean(footer) && !side && 'pb-1',
        )}
      >
        {children}
      </div>
      {footer ? (
        <footer
          className={cn(
            'flex shrink-0 flex-wrap items-center justify-end gap-2 px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]',
            'max-md:[&>button]:min-h-12! max-md:[&>button]:flex-1',
            side ? 'border-t border-line md:px-6 md:py-3.5' : 'md:px-5 md:pt-4 md:pb-5',
          )}
        >
          {footer}
        </footer>
      ) : null}
    </dialog>
  );
}
