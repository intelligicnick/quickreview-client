import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { Alert, Button, ConfirmDialog, Dialog, IconButton, useIsMobile } from '../ui';

type Props = {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  dirty?: boolean;
  busy?: boolean;
  error?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Compact dialog on desktop and bottom sheet on phones. */
  sheet?: boolean;
  /** Delete action: in the footer on desktop, in the header on phones. */
  onDelete?: () => void;
  deleteLabel?: string;
  /** Primary submit button bound to a form id. */
  submit?: { form: string; label: string; busyLabel?: string; disabled?: boolean; danger?: boolean; extra?: ReactNode };
};

const CloseContext = createContext<() => void>(() => {});
const NestedContext = createContext(false);

/** Cancel button that respects the unsaved-changes guard. */
export function DialogCancel({ disabled, label = 'Cancel' }: { disabled?: boolean; label?: string }) {
  const close = useContext(CloseContext);
  return <Button variant="secondary" disabled={disabled} onClick={close}>{label}</Button>;
}

export function CatalogDialog({ title, description, onClose, dirty, busy, error, children, footer, sheet, onDelete, deleteLabel = 'Delete', submit }: Props) {
  const id = useId();
  const mobile = useIsMobile();
  const [asking, setAsking] = useState(false);
  const [header, setHeader] = useState<HTMLElement | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const close = () => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  };
  const latest = useRef(close);
  latest.current = close;

  const nested = useContext(NestedContext);
  useEffect(() => {
    if (nested) return;
    // A same-URL entry lets Back close the editor before leaving the catalogue.
    const push = () => history.pushState({ ...history.state, catalogueDialog: id }, '');
    const timer = window.setTimeout(push, 0);
    const back = () => {
      if (history.state?.catalogueDialog === id) return;
      push();
      latest.current();
    };
    window.addEventListener('popstate', back);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('popstate', back);
      if (history.state?.catalogueDialog === id) history.back();
    };
  }, [id, nested]);

  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy, dirty]);

  const headerDelete = Boolean(onDelete) && mobile && !sheet;
  useEffect(() => {
    // The shared Dialog has no header slot, so the phone delete action is attached to its header.
    setHeader(headerDelete ? body.current?.closest('dialog')?.querySelector('header') ?? null : null);
  }, [headerDelete]);

  const actions = submit ? (
    <>
      {error && <Alert variant="error" className="max-h-28 w-full overflow-y-auto">{error}</Alert>}
      {onDelete && !headerDelete && <Button variant="danger" disabled={busy} onClick={onDelete}>{deleteLabel}</Button>}
      {(!mobile || sheet) && <DialogCancel disabled={busy} />}
      {submit.extra}
      <Button type="submit" form={submit.form} variant={submit.danger ? 'danger' : 'primary'} loading={busy} disabled={submit.disabled}>
        {busy ? submit.busyLabel ?? 'Saving…' : submit.label}
      </Button>
    </>
  ) : footer;

  return (
    <CloseContext.Provider value={close}>
      <Dialog open variant={sheet ? 'center' : 'side'} title={title} description={description} onClose={close} busy={busy} footer={actions}>
        <div ref={body} className="text-ink"><NestedContext.Provider value>{children}</NestedContext.Provider></div>
        {headerDelete && header && createPortal(
          <IconButton variant="ghost" aria-label={deleteLabel} disabled={busy} onClick={onDelete}><Trash2 aria-hidden /></IconButton>,
          header,
        )}
        <ConfirmDialog open={asking} title="Discard your changes?" confirmLabel="Discard" cancelLabel="Keep editing"
          onConfirm={() => { setAsking(false); onClose(); }} onClose={() => setAsking(false)}>
          You have unsaved changes. They will be lost if you close this.
        </ConfirmDialog>
      </Dialog>
    </CloseContext.Provider>
  );
}
