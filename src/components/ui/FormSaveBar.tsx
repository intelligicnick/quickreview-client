import { useEffect } from 'react';
import { Alert } from './Alert';
import { Button } from './Button';
import { StatusPill } from './StatusPill';
import { cn } from '../../lib/cn';

type Props = {
  pristine: boolean;
  busy?: boolean;
  onDiscard: () => void;
  onSave: () => void;
  saveLabel: string;
  helper?: string;
  error?: string | null;
  className?: string;
};

/** Place as the last child of the form: it sticks to the viewport bottom while there are unsaved edits. */
export function FormSaveBar({
  pristine,
  busy = false,
  onDiscard,
  onSave,
  saveLabel,
  helper,
  error,
  className,
}: Props) {
  useEffect(() => {
    if (pristine) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    // BrowserRouter has no blocker, so guard in-app links in the capture phase.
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
  }, [pristine]);

  const floating = !pristine || busy;
  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-xl border border-line bg-white p-3 md:px-4',
        floating && 'save-bar z-20 md:sticky md:bottom-4 md:shadow-[var(--shadow-save-bar,0_4px_12px_rgb(16_24_40/8%))]',
        className,
      )}
    >
      {error ? <Alert variant="error">{error}</Alert> : null}
      <div className="flex flex-wrap items-center gap-2">
        <div className={cn('min-w-0 flex-1 basis-40', floating && 'max-md:sr-only')}>
          <div role="status" className="text-[13px]/[19px] text-muted">
            {busy ? 'Saving…' : pristine ? 'All changes saved' : <StatusPill variant="pending" label="Unsaved changes" dot />}
          </div>
          {helper ? <p className="mt-1 text-xs/[17px] text-muted">{helper}</p> : null}
        </div>
        <div className="ml-auto flex max-w-full gap-2 max-md:w-full max-md:[&>button]:flex-1">
          <Button variant="secondary" onClick={onDiscard} disabled={pristine || busy}>
            Discard
          </Button>
          <Button onClick={onSave} disabled={pristine} loading={busy}>
            {busy ? 'Saving…' : saveLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
