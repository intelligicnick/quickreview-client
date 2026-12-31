import type { PluginConfigField } from '../../lib/plugins/types';
import { Field, Switch } from '../ui';

type Props = {
  fields: PluginConfigField[];
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  idPrefix?: string;
  disabled?: boolean;
};

const LABEL = 'text-[13px]/[18px] font-medium text-body';

export function PluginConfigForm({ fields, values, onChange, idPrefix = 'pf', disabled }: Props) {
  if (fields.length === 0) {
    return <p className="text-muted">This plugin has no settings.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {fields.map((field) => {
        const id = `${idPrefix}-${field.key}`;
        const val = values[field.key] ?? field.default;
        const set = (next: unknown) => onChange({ ...values, [field.key]: next });
        const text = typeof val === 'string' ? val : '';

        if (field.type === 'boolean') {
          return <Switch key={field.key} id={id} label={field.label} checked={val === true} disabled={disabled} onChange={set} />;
        }
        if (field.type === 'textarea') {
          return (
            <div key={field.key} className="flex flex-col gap-1.5">
              <label htmlFor={id} className={LABEL}>{field.label}</label>
              <textarea id={id} className="field" rows={5} maxLength={field.maxLength} placeholder={field.placeholder}
                disabled={disabled} value={text} onChange={(e) => set(e.target.value)} />
              {field.maxLength && <p className="self-end text-xs text-muted">{text.length}/{field.maxLength}</p>}
            </div>
          );
        }
        if (field.type === 'color') {
          return (
            <div key={field.key} className="flex flex-col gap-1.5">
              <label htmlFor={id} className={LABEL}>{field.label}</label>
              <div className="flex items-center gap-3">
                <input id={id} type="color" disabled={disabled} value={text || '#000000'} onChange={(e) => set(e.target.value)}
                  className="h-11 w-16 cursor-pointer rounded-lg border border-(--color-control-border) bg-white p-1 md:h-10" />
                <span className="text-sm text-body uppercase tabular-nums">{text}</span>
              </div>
            </div>
          );
        }
        return (
          <Field key={field.key} id={id} label={field.label} maxLength={field.maxLength} placeholder={field.placeholder}
            disabled={disabled} value={text} onChange={(e) => set(e.target.value)} />
        );
      })}
    </div>
  );
}
