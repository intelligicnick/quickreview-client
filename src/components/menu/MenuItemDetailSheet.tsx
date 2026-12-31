import type { ReactNode } from 'react';
import { MenuItemDescription } from './MenuItemDescription';
import { MenuItemImageCarousel } from './MenuItemImageCarousel';
import { MenuSheet, type MenuPlacement } from './MenuSheet';

type Props = {
  onClose: () => void;
  name: string;
  description: string | null;
  imageUrls?: string[];
  imageUrl?: string | null;
  vegMark: ReactNode;
  footer?: ReactNode;
  placement?: MenuPlacement;
};

export function MenuItemDetailSheet({ onClose, name, description, imageUrls, imageUrl, vegMark, footer, placement }: Props) {
  return (
    <MenuSheet title={<>{vegMark}{name}</>} onClose={onClose} placement={placement} footer={footer}>
      {(imageUrls?.length || imageUrl) ? <MenuItemImageCarousel swipe imageUrls={imageUrls} imageUrl={imageUrl} alt={name} className="aspect-[16/10] max-h-56 w-full" /> : null}
      <div className="px-4 py-3 [overflow-wrap:anywhere]">
        {description?.trim() ? <MenuItemDescription text={description} className="text-body" /> : <p className="text-muted">No description for this item.</p>}
      </div>
    </MenuSheet>
  );
}
