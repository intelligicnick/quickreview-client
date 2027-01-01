import { ArrowUpDown, Pencil, Star, Trash2 } from 'lucide-react';
import type { Hub, MenuCategory, MenuItem } from '../../pages/QuickMenuPage';
import { cn } from '../../lib/cn';
import { formatMenuItemPrice, formatMenuItemPriceDetail, itemPriceVariants } from '../../lib/menu-pricing';
import { dragIdFromDataTransfer } from '../../lib/reorder';
import { IconButton } from '../ui';
import { CatalogActionMenu } from './CatalogActionMenu';
import { ToggleSwitch } from './ToggleSwitch';
import { VegMark } from '../menu/VegMark';
import { plainMenuDescription } from '../../lib/menu-description';
import { itemPhoto, rowIcon, Thumb } from './catalog-ui';

type Props = {
  hub: Hub;
  category: MenuCategory;
  item: MenuItem;
  mobile: boolean;
  selected: boolean;
  selecting: boolean;
  position?: number;
  tint: number;
  onSelect: () => void;
  onEdit: () => void;
  onMove: (id: string, target?: number) => void;
  onDelete: () => void;
  onAvailable: () => void;
  onFeature: () => void;
};

const tints = ['bg-blue-50 text-brand-dark', 'bg-green-50 text-green-700', 'bg-amber-50 text-amber-800', 'bg-(--color-tile-purple) text-(--color-tile-purple-text)'];
export function CatalogItemCard({ hub, category, item, mobile, selected, selecting, position, tint, onSelect, onEdit, onMove, onAvailable, onDelete, onFeature }: Props) {
  const { canManage, copy } = hub;
  const variants = itemPriceVariants(item, category.priceVariants, hub.priceVariantScope === 'category');
  const price = formatMenuItemPrice(item);
  const feature = copy.tabs.find((t) => t.id === 'featured' && t.enabled);
  const draggable = canManage && position != null;
  const status = item.isAvailable ? 'Active' : 'Unavailable';
  const checkbox = canManage && <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select ${item.name}`} className="size-5 shrink-0 accent-brand md:size-4" />;
  const toggle = <ToggleSwitch checked={item.isAvailable} label={`Available: ${item.name}`} text={mobile ? undefined : status} disabled={!canManage} onChange={onAvailable} />;
  const menu = canManage && (
    <CatalogActionMenu className={rowIcon} ariaLabel={`More actions for ${item.name}`} title={item.name} actions={[
      ...(mobile ? [{ label: 'Edit details & prices', icon: <Pencil aria-hidden />, onClick: onEdit }] : []),
      ...(feature ? [{ label: `${item.isFeatured ? 'Remove from' : 'Add to'} ${feature.label.toLowerCase()}`, icon: <Star aria-hidden />, onClick: onFeature }] : []),
      { label: `Move within ${copy.categoryLabel.toLowerCase()}`, icon: <ArrowUpDown aria-hidden />, disabled: category.itemCount < 2, onClick: () => onMove(item.id) },
      { label: `Delete ${copy.itemLabel.toLowerCase()}`, icon: <Trash2 aria-hidden />, danger: true, onClick: onDelete },
    ]} />
  );

  if (mobile) {
    return (
      <li className={cn('flex min-h-16 items-center gap-1 py-2 pl-3', canManage ? 'pr-1' : 'pr-3', selected && 'bg-blue-50')}>
        {selecting && <label className="-ml-2 grid size-11 shrink-0 place-items-center">{checkbox}</label>}
        <button type="button" disabled={!canManage} onClick={selecting ? onSelect : onEdit} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <Thumb src={itemPhoto(item)} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px]/[22px] font-semibold text-ink">
              {copy.showVegBadge && <VegMark isNonVeg={item.isNonVeg} />}{item.name}
            </span>
            <span className="block truncate text-[13px]/[19px] text-muted tabular-nums">{item.isAvailable ? '' : 'Unavailable · '}{price} · {category.name}</span>
          </span>
        </button>
        {!selecting && <>{toggle}{menu}</>}
      </li>
    );
  }

  const caption = plainMenuDescription(item.description);
  const vegMark = copy.showVegBadge ? <VegMark isNonVeg={item.isNonVeg} /> : null;
  return (
    <tr className={cn(selected && 'bg-blue-50')}
      onDragOver={(e) => { if (draggable) e.preventDefault(); }}
      onDrop={(e) => {
        e.preventDefault();
        const from = dragIdFromDataTransfer(e.dataTransfer);
        if (draggable && from && from !== item.id) onMove(from, position);
      }}>
      {canManage && <td className="w-10">{checkbox}</td>}
      <td className="w-full max-w-0">
        <div className={cn('flex min-w-0 items-center gap-3', draggable && 'cursor-grab')} draggable={draggable} onDragStart={(e) => e.dataTransfer.setData('text/plain', item.id)}>
          <Thumb src={itemPhoto(item)} />
          <div className="min-w-0">
            {canManage
              ? <button type="button" onClick={onEdit} title={item.name} className="block max-w-full truncate text-left font-semibold text-ink hover:text-brand-dark">{vegMark}{item.name}</button>
              : <p className="truncate font-semibold text-ink" title={item.name}>{vegMark}{item.name}</p>}
            {caption && <p className="truncate text-xs/4 text-muted">{caption}</p>}
          </div>
        </div>
      </td>
      <td>
        <span title={category.name} className={cn('block w-fit max-w-[120px] truncate rounded-md px-2 text-xs/6 font-semibold', tints[tint % tints.length])}>{category.name}</span>
      </td>
      <td className="text-right whitespace-nowrap" title={formatMenuItemPriceDetail(item, variants)}>{price}</td>
      <td className="w-[132px]">{toggle}</td>
      {canManage && (
        <td>
          <div className="flex justify-end gap-1.5">
            <IconButton className={rowIcon} aria-label={`Edit ${item.name}`} onClick={onEdit}><Pencil aria-hidden /></IconButton>
            {menu}
          </div>
        </td>
      )}
    </tr>
  );
}
