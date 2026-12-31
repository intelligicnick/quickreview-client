import { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ProductOptionDraft } from '../../lib/menu-pricing';
import { Button, ConfirmDialog, IconButton } from '../ui';
import { control, labelText } from './catalog-ui';
import { MenuPriceInput, priceRow } from './MenuItemPriceInputs';

type Props = {
  options: ProductOptionDraft[];
  singlePrice: string;
  onOptionsChange: (options: ProductOptionDraft[]) => void;
  onSinglePriceChange: (value: string) => void;
};

export function ItemPriceVariantsEditor({ options, singlePrice, onOptionsChange, onSinglePriceChange }: Props) {
  const editor = useRef<HTMLDivElement>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const update = (index: number, patch: Partial<ProductOptionDraft>) =>
    onOptionsChange(options.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const remove = (index: number) => onOptionsChange(options.filter((_, i) => i !== index));

  function add() {
    onOptionsChange([...options, { name: '', price: options.length ? '' : singlePrice }]);
    requestAnimationFrame(() => {
      editor.current?.querySelectorAll<HTMLInputElement>('input[name="variation"]')[options.length]?.focus();
    });
  }

  return (
    <div ref={editor} className="flex flex-col gap-2 md:gap-3">
      {!options.length && <MenuPriceInput label="Price" value={singlePrice} onChange={onSinglePriceChange} />}
      {options.length > 0 && <div aria-hidden className={`${priceRow} -mb-0.5 md:-mb-1.5 ${labelText}`}><span>Size</span><span>Price</span><span className="w-11 md:w-9" /></div>}
      {options.map((row, index) => (
        <div key={row.id ?? `opt-${index}`} className={priceRow}>
          <input name="variation" aria-label={`Size ${index + 1}`} className={`${control} w-full min-w-0 px-3`}
            placeholder="e.g. Large" maxLength={80} required pattern=".*\S.*" title="Enter a size name"
            value={row.name} onChange={(e) => update(index, { name: e.target.value })} />
          <MenuPriceInput hideLabel label={`Price ${index + 1}`} value={row.price} onChange={(price) => update(index, { price })} />
          <div className="flex min-h-12 items-center md:min-h-10">
            <IconButton variant="ghost" aria-label={`Remove ${row.name || `size ${index + 1}`}`} onClick={() => (row.id ? setRemoving(index) : remove(index))}>
              <Trash2 aria-hidden />
            </IconButton>
          </div>
        </div>
      ))}
      <Button variant="link" className="self-start" disabled={options.length >= 12} onClick={add}>
        <Plus aria-hidden />{options.length >= 12 ? '12 sizes maximum' : 'Add size'}
      </Button>
      <ConfirmDialog open={removing !== null} title="Remove this size?" confirmLabel="Remove" onClose={() => setRemoving(null)}
        onConfirm={() => { if (removing !== null) remove(removing); setRemoving(null); }}>
        “{removing !== null ? options[removing]?.name : ''}” and its price will be removed when you save.
      </ConfirmDialog>
    </div>
  );
}
