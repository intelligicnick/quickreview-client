import { Button } from './Button';
import { cn } from '../../lib/cn';

type Props = {
  pristine: boolean;
  busy?: boolean;
  onDiscard: () => void;
  onSave: () => void;
  saveLabel: string;
  helper?: string;
  className?: string;
};

export function FormSaveBar({
  pristine,
  busy = false,
  onDiscard,
  onSave,
  saveLabel,
  helper,
  className,
}: Props) {
  const status = pristine ? 'All changes saved' : 'You have unsaved changes';
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4',
        className,
      )}
    >
      <p className="text-xs text-muted">
        {helper ?? (
          <span className={cn(!pristine && 'font-semibold text-ink')}>{status}</span>
        )}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" type="button" onClick={onDiscard} disabled={pristine || busy}>
          Discard
        </Button>
        <Button size="sm" type="button" onClick={onSave} disabled={pristine || busy}>
          {busy ? 'Saving…' : saveLabel}
        </Button>
      </div>
    </div>
  );
}