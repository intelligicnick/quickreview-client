import { useRef } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, IconButton } from '../ui';
import { control } from './catalog-ui';

export type SizeDraft = { id?: string; name: string };

export const cleanSizes = (rows: SizeDraft[]) => rows.map(({ id, name }) => ({ id, name: name.trim() }));

export function sizesError(rows: SizeDraft[]) {
  const names = rows.map((row) => row.name.trim().toLowerCase());
  if (names.includes('')) return 'Enter a name for every size.';
  return new Set(names).size !== names.length ? 'Use a different name for each size.' : '';
}

export function CategoryPriceVariantsEditor({ rows, onChange }: { rows: SizeDraft[]; onChange: (rows: SizeDraft[]) => void }) {
  const list = useRef<HTMLDivElement>(null);
  return (
    <fieldset className="min-w-0">
      <legend className="text-base/[23px] font-semibold text-ink">Sizes</legend>
      <p className="text-[13px]/[19px] text-muted">
        {rows.length ? 'Every item in this category gets a price for each size.' : 'Items in this category have one price.'}
      </p>
      <div ref={list} className="mt-3 flex flex-col gap-2">
        {rows.map((row, index) => (
          <div key={row.id ?? `new-${index}`} className="flex items-center gap-2">
            <input className={`${control} min-w-0 flex-1 px-3`} value={row.name} maxLength={80} required placeholder="e.g. Large"
              aria-label={`Size ${index + 1}`}
              onChange={(e) => onChange(rows.map((r, i) => (i === index ? { ...r, name: e.target.value } : r)))} />
            <IconButton variant="ghost" aria-label={`Remove ${row.name || `size ${index + 1}`}`} onClick={() => onChange(rows.filter((_, i) => i !== index))}>
              <Trash2 aria-hidden />
            </IconButton>
          </div>
        ))}
      </div>
      <Button variant="link" className="mt-2" disabled={rows.length >= 12} onClick={() => {
        onChange([...rows, { name: '' }]);
        requestAnimationFrame(() => list.current?.querySelectorAll('input')[rows.length]?.focus());
      }}>
        <Plus aria-hidden />{rows.length >= 12 ? '12 sizes maximum' : 'Add size'}
      </Button>
    </fieldset>
  );
}
