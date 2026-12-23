import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { MenuItemDescription } from './MenuItemDescription';
import { MenuItemImageCarousel, type MenuImagePlaceholder } from './MenuItemImageCarousel';

type Props = {
  open: boolean;
  onClose: () => void;
  name: string;
  description: string | null;
  imageUrls?: string[];
  imageUrl?: string | null;
  imagePlaceholder: MenuImagePlaceholder;
  vegMark: ReactNode;
  priceLabel?: string | null;
  cartSlot?: ReactNode;
  placement?: 'viewport' | 'panel';
};

export function MenuItemDetailSheet({
  open,
  onClose,
  name,
  description,
  imageUrls,
  imageUrl,
  imagePlaceholder,
  vegMark,
  priceLabel,
  cartSlot,
  placement = 'viewport',
}: Props) {
  if (!open) return null;

  const hasImage = Boolean(imageUrls?.length || imageUrl);
  const overlayClass = placement === 'panel' ? 'absolute inset-0 z-30' : 'fixed inset-0 z-50';

  return (
    <div
      className={`${overlayClass} flex items-end justify-center bg-ink/40 p-4 sm:items-center`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-item-detail-title"
    >
      <button type="button" className="absolute inset-0" aria-label="Close details" onClick={onClose} />
      <div
        className={`relative flex max-h-[85dvh] w-full flex-col rounded-2xl border border-line bg-white shadow-xl ${
          placement === 'panel' ? 'max-w-none' : 'max-w-lg'
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <h2 id="menu-item-detail-title" className="min-w-0 text-lg font-bold leading-snug text-ink">
            {vegMark}
            {name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-2 text-muted hover:bg-paper"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {hasImage ? (
            <div className="aspect-[16/10] max-h-48 w-full overflow-hidden bg-surface-2">
              <MenuItemImageCarousel
                imageUrls={imageUrls}
                imageUrl={imageUrl}
                alt={name}
                placeholder={imagePlaceholder}
                size="tile"
                embedded
              />
            </div>
          ) : null}
          <div className="px-4 py-3">
            {description?.trim() ? (
              <MenuItemDescription text={description} className="text-sm leading-relaxed text-muted" />
            ) : (
              <p className="text-sm text-muted">No description for this item.</p>
            )}
          </div>
        </div>
        {cartSlot || priceLabel ? (
          <div className="border-t border-line px-4 py-3">
            {cartSlot ?? (
              priceLabel ? <p className="text-lg font-bold tabular-nums text-ink">{priceLabel}</p> : null
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}