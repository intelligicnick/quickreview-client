import { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ItemExtraDraft } from '../../lib/menu-pricing';
import { Button, ConfirmDialog, IconButton } from '../ui';
import { control, labelText } from './catalog-ui';
import { MenuPriceInput, priceRow } from './MenuItemPriceInputs';

type Props = {
  extras: ItemExtraDraft[];
  onChange: (extras: ItemExtraDraft[]) => void;
};

export function ItemExtrasEditor({ extras, onChange }: Props) {
  const editor = useRef<HTMLDivElement>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const update = (index: number, patch: Partial<ItemExtraDraft>) =>
    onChange(extras.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const remove = (index: number) => onChange(extras.filter((_, i) => i !== index));

  function add() {
    onChange([...extras, { name: '', price: '' }]);
    requestAnimationFrame(() => {
      editor.current?.querySelectorAll<HTMLInputElement>('input[name="extra"]')[extras.length]?.focus();
    });
  }

  return (
    <div ref={editor} className="flex flex-col gap-2 md:gap-3">
      {extras.length > 0 && (
        <div aria-hidden className={`${priceRow} -mb-0.5 md:-mb-1.5 ${labelText}`}>
          <span>Option</span><span>Extra price</span><span className="w-11 md:w-9" />
        </div>
      )}
      {extras.map((row, index) => (
        <div key={row.id ?? `extra-${index}`} className={priceRow}>
          <input name="extra" aria-label={`Customize ${index + 1}`} className={`${control} w-full min-w-0 px-3`}
            placeholder={index % 2 ? 'Without curry patta' : 'Add ghee'} maxLength={80}
            value={row.name} onChange={(e) => update(index, { name: e.target.value })} />
          <MenuPriceInput hideLabel optional label={`Extra price ${index + 1}`} value={row.price}
            onChange={(price) => update(index, { price })} />
          <div className="flex min-h-12 items-center md:min-h-10">
            <IconButton variant="ghost" aria-label={`Remove ${row.name || `option ${index + 1}`}`}
              onClick={() => (row.id ? setRemoving(index) : remove(index))}>
              <Trash2 aria-hidden />
            </IconButton>
          </div>
        </div>
      ))}
      <Button variant="link" className="self-start" disabled={extras.length >= 20} onClick={add}>
        <Plus aria-hidden />{extras.length >= 20 ? '20 options maximum' : 'Add customize option'}
      </Button>
      <ConfirmDialog open={removing !== null} title="Remove this option?" confirmLabel="Remove" onClose={() => setRemoving(null)}
        onConfirm={() => { if (removing !== null) remove(removing); setRemoving(null); }}>
        “{removing !== null ? extras[removing]?.name : ''}” will be removed when you save.
      </ConfirmDialog>
    </div>
  );
}