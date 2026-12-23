import type { PluginConfigField } from '../../lib/plugins/types';

type Props = {
  fields: PluginConfigField[];
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  idPrefix?: string;
};

export function PluginConfigForm({ fields, values, onChange, idPrefix = 'pf' }: Props) {
  if (fields.length === 0) {
    return <p className="text-sm text-muted">No settings for this plugin.</p>;
  }

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const id = `${idPrefix}-${field.key}`;
        const val = values[field.key];
        if (field.type === 'boolean') {
          return (
            <label key={field.key} className="flex items-center gap-2 text-sm font-medium">
              <input
                id={id}
                type="checkbox"
                className="h-4 w-4 rounded border-line"
                checked={val === true}
                onChange={(e) => onChange({ ...values, [field.key]: e.target.checked })}
              />
              {field.label}
            </label>
          );
        }
        if (field.type === 'textarea') {
          return (
            <label key={field.key} className="block text-sm">
              <span className="font-medium">{field.label}</span>
              <textarea
                id={id}
                className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2"
                rows={4}
                maxLength={field.maxLength}
                placeholder={field.placeholder}
                value={typeof val === 'string' ? val : ''}
                onChange={(e) => onChange({ ...values, [field.key]: e.target.value })}
              />
            </label>
          );
        }
        return (
          <label key={field.key} className="block text-sm">
            <span className="font-medium">{field.label}</span>
            <input
              id={id}
              type={field.type === 'color' ? 'color' : 'text'}
              className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2"
              maxLength={field.maxLength}
              placeholder={field.placeholder}
              value={typeof val === 'string' ? val : ''}
              onChange={(e) => onChange({ ...values, [field.key]: e.target.value })}
            />
          </label>
        );
      })}
    </div>
  );
}