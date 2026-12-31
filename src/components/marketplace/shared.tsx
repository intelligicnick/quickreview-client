import { useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '../../lib/api';
import { ConfirmDialog } from '../ui';

export const errorText = (err: unknown, fallback: string) => (err instanceof ApiError && err.message) || fallback;

/** Bordered frame for loading and error states. */
export function StateFrame({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-line bg-white">{children}</div>;
}

/** Grey icon tile at the start of a list row. */
export function RowIcon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-paper text-body [&>svg]:size-[18px]">
      {children}
    </span>
  );
}

/** Warns before reloading or following an in-app link while a form has unsaved input. */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    const guard = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || event.metaKey || event.ctrlKey) return;
      if (link.origin !== location.origin || link.pathname === location.pathname) return;
      if (!window.confirm('Leave without saving your changes?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', guard, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guard, true);
    };
  }, [dirty]);
}

/** Asks before closing a dialog that holds unsaved input. */
export function useDiscardGuard(dirty: boolean, close: () => void) {
  const [asking, setAsking] = useState(false);
  useLeaveGuard(dirty);
  return {
    requestClose: () => (dirty ? setAsking(true) : close()),
    confirm: (
      <ConfirmDialog
        open={asking}
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          close();
        }}
      >
        What you entered here won’t be saved.
      </ConfirmDialog>
    ),
  };
}
