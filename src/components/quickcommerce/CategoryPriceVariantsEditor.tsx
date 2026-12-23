import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { isSnapshotEqual, snapshotJson } from '../../lib/form-snapshot';
import type { PriceVariant } from '../../lib/menu-pricing';

type Props = {
  variants: PriceVariant[];
  busy?: boolean;
  onSave: (names: { id?: string; name: string }[]) => void | Promise<void>;
};

function rowsFingerprint(rows: { id?: string; name: string }[]) {
  return snapshotJson(rows.map((r) => ({ id: r.id, name: r.name.trim() })).filter((r) => r.name));
}

function variantsFingerprint(variants: PriceVariant[]) {
  return snapshotJson(variants.map((v) => ({ id: v.id, name: v.name.trim() })));
}

export function CategoryPriceVariantsEditor({ variants, busy = false, onSave }: Props) {
  const [rows, setRows] = useState<{ id?: string; name: string }[]>(() =>
    variants.map((v) => ({ id: v.id, name: v.name })),
  );
  const [newName, setNewName] = useState('');

  useEffect(() => {
    setRows(variants.map((v) => ({ id: v.id, name: v.name })));
  }, [variants]);

  const pristine = useMemo(
    () => isSnapshotEqual(rowsFingerprint(rows), variantsFingerprint(variants)),
    [rows, variants],
  );

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg border border-line/80 bg-paper/40 px-2 py-1.5 text-xs">
      <span className="shrink-0 font-semibold text-muted">Sizes</span>
      {rows.map((row, index) => (
        <span
          key={row.id ?? `new-${index}`}
          className="inline-flex items-center gap-0.5 rounded-md border border-line bg-white pl-1.5"
        >
          <input
            className="w-[4.5rem] border-0 bg-transparent py-1 text-xs font-medium text-ink outline-none"
            value={row.name}
            disabled={busy}
            aria-label={`Size ${index + 1}`}
            onChange={(e) =>
              setRows((prev) =>
                prev.map((r, i) => (i === index ? { ...r, name: e.target.value } : r)),
              )
            }
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
            className="rounded-r-md px-1 py-1 text-muted hover:bg-red-50 hover:text-red-700"
            aria-label={`Remove ${row.name || 'size'}`}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        className="w-[6.5rem] rounded-md border border-line bg-white px-1.5 py-1 text-xs"
        placeholder="Add size…"
        value={newName}
        disabled={busy}
        onChange={(e) => setNewName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const name = newName.trim();
          if (!name) return;
          setRows((prev) => [...prev, { name }]);
          setNewName('');
        }}
      />
      <button
        type="button"
        disabled={busy || !newName.trim()}
        onClick={() => {
          const name = newName.trim();
          if (!name) return;
          setRows((prev) => [...prev, { name }]);
          setNewName('');
        }}
        className="rounded-md border border-line bg-white px-2 py-1 font-semibold text-ink disabled:opacity-40"
      >
        Add
      </button>
      <button
        type="button"
        disabled={busy || pristine || rows.some((r) => !r.name.trim())}
        onClick={() =>
          void onSave(rows.map((r) => ({ id: r.id, name: r.name.trim() })).filter((r) => r.name))
        }
        className="rounded-md bg-brand px-2 py-1 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        Save
      </button>
    </div>
  );
}