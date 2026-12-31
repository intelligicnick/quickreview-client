import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCrm } from '../../lib/crm/context';
import { Alert, Button, ConfirmDialog, Dialog, MobileActionBar, useIsMobile } from '../ui';
import { CrmSubpage } from './CrmSubpage';

/** Warns before leaving the page with unsaved edits. */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    // BrowserRouter has no blocker, so guard in-app links in the capture phase.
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
  }, [dirty]);
}

export type CrmSubmit = ReturnType<typeof useCrmSubmit>;

/**
 * Applies a change once, then waits for the server. A retry after a failed save
 * only resends, so records are never duplicated.
 */
export function useCrmSubmit() {
  const { saveNow } = useCrm();
  const pending = useRef<(() => void) | null>(null);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit(apply: () => () => void) {
    if (running.current) return;
    running.current = true;
    pending.current ??= apply();
    setBusy(true);
    try {
      await saveNow();
      setFailed(false);
      pending.current();
      pending.current = null;
    } catch {
      setFailed(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { submit, busy, failed };
}

export function SaveError({ form }: { form: CrmSubmit }) {
  return form.failed
    ? <Alert variant="error">This wasn’t saved to your account. Check your connection and try again.</Alert>
    : null;
}

type Host = { formId: string; setDirty: (dirty: boolean) => void; setBusy: (busy: boolean) => void; close: () => void };
const HostContext = createContext<Host | null>(null);

/** Dialog (bottom sheet or full screen on phones) that hosts a CrmForm. */
export function CrmFormDialog({ title, description, long, onClose, children }: {
  title: string; description?: string; long?: boolean; onClose: () => void; children: ReactNode;
}) {
  const formId = useId();
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  useUnsavedGuard(dirty);
  const close = useCallback(() => (dirty ? setAsking(true) : onClose()), [dirty, onClose]);
  return (
    <HostContext.Provider value={{ formId, setDirty, setBusy, close }}>
      <div className={long ? 'crm-form-drawer contents' : 'contents'}>
        <Dialog open title={title} description={description} variant={long ? 'side' : 'center'} busy={busy} onClose={close}>
          {children}
        </Dialog>
      </div>
      <ConfirmDialog open={asking} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing"
        onConfirm={onClose} onClose={() => setAsking(false)}>
        What you entered here won’t be saved.
      </ConfirmDialog>
    </HostContext.Provider>
  );
}

/** Full-page host for a CrmForm. */
export function CrmFormPage({ title, backTo, backLabel, children }: {
  title: string; backTo: string; backLabel: string; children: ReactNode;
}) {
  const formId = useId();
  const navigate = useNavigate();
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  useUnsavedGuard(dirty);
  const leave = () => navigate(backTo);
  const close = () => { if (!busy) { if (dirty) setAsking(true); else leave(); } };
  return (
    <HostContext.Provider value={{ formId, setDirty, setBusy, close }}>
      <CrmSubpage title={title} backTo={backTo} backLabel={backLabel} onBack={close} close>
        <div className="rounded-xl border border-line bg-white p-4 md:max-w-xl md:p-5">{children}</div>
      </CrmSubpage>
      <ConfirmDialog open={asking} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing"
        onConfirm={leave} onClose={() => setAsking(false)}>
        What you entered here won’t be saved.
      </ConfirmDialog>
    </HostContext.Provider>
  );
}

export function CrmForm({ form, dirty, submitLabel, onSubmit, page, children }: {
  form: CrmSubmit; dirty: boolean; submitLabel: string; onSubmit: () => void; page?: boolean; children: ReactNode;
}) {
  const host = useContext(HostContext);
  const mobile = useIsMobile();
  const setDirty = host?.setDirty;
  const setBusy = host?.setBusy;
  useEffect(() => { setDirty?.(dirty && !form.failed); }, [setDirty, dirty, form.failed]);
  useEffect(() => { setBusy?.(form.busy); }, [setBusy, form.busy]);

  function handle(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (form.failed) void form.submit(() => () => undefined);
    else onSubmit();
  }

  const actions = (
    <>
      <Button variant="secondary" disabled={form.busy} onClick={host?.close}>{form.failed ? 'Close' : 'Cancel'}</Button>
      <Button type="submit" form={host?.formId} loading={form.busy}>
        {form.busy ? 'Saving…' : form.failed ? 'Try again' : submitLabel}
      </Button>
    </>
  );
  return (
    <form id={host?.formId} onSubmit={handle} className="flex flex-col gap-4 pt-1">
      <SaveError form={form} />
      <fieldset disabled={form.busy || form.failed} className="flex flex-col gap-4">{children}</fieldset>
      {page && mobile
        ? <MobileActionBar hideNav>{actions}</MobileActionBar>
        : <div className="crm-form-actions flex justify-end gap-2 pt-1 max-md:[&>button]:flex-1">{actions}</div>}
    </form>
  );
}
