import { useId, useState, type ReactNode } from 'react';
import { errorText } from '../../lib/revisit-merchant';
import { Button, FormSaveBar, MobileActionBar, Switch, useIsMobile } from '../ui';

export function useSave(save: () => Promise<void>, fallback: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  async function run() {
    setBusy(true);
    setError(null);
    try {
      await save();
      setSaved(true);
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, saved, run, clearError: () => setError(null) };
}

export function RevisitSaveBar({ pristine, state, onSave, onDiscard }: {
  pristine: boolean;
  state: ReturnType<typeof useSave>;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const mobile = useIsMobile();
  if (mobile && pristine && !state.busy) {
    return (
      <MobileActionBar hideNav>
        <Button disabled>{state.saved ? 'All changes saved' : 'Save changes'}</Button>
        <span role="status" className="sr-only">{state.saved ? 'All changes saved' : ''}</span>
      </MobileActionBar>
    );
  }
  return (
    <FormSaveBar pristine={pristine} busy={state.busy} error={state.error} saveLabel="Save changes" onSave={onSave}
      onDiscard={() => { state.clearError(); onDiscard(); }} />
  );
}

export function SwitchRow({ label, description, badge, checked, onChange, disabled }: {
  label: string;
  description: string;
  badge?: ReactNode;
  checked: boolean;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={disabled ? 'text-sm/5 font-semibold text-body' : 'text-[15px]/[22px] font-semibold'}>{label}</span>
          {badge}
        </div>
        <p className="text-[13px]/[19px] text-muted">{description}</p>
      </div>
      <div className="flex shrink-0 [&>button]:min-w-11 [&>button]:justify-end md:[&>button]:min-w-0 [&_span[id]]:sr-only">
        <Switch id={id} label={label} checked={checked}
          disabled={disabled} onChange={(v) => onChange?.(v)} />
      </div>
    </div>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px]/[18px] font-medium text-body">{label}</label>
      <select id={id} className="field max-md:min-h-12!" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}
