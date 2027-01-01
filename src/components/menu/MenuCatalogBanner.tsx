import { Phone } from 'lucide-react';
import { mediaSrc } from '../../lib/api';
import { cn } from '../../lib/cn';
import type { MenuHours } from '../../lib/location-hours';

type Props = {
  locationName: string;
  address: string | null;
  phone: string | null;
  hours?: MenuHours | null;
  bannerImageUrl?: string | null;
  compact?: boolean;
  /** Full-width guest menu: shrink while pinned after scroll. */
  collapsed?: boolean;
};

export function MenuCatalogBanner({ locationName, address, phone, hours, bannerImageUrl, compact, collapsed }: Props) {
  const tel = phone?.trim() ? phone.replace(/\s/g, '') : null;
  const Heading = compact ? 'h3' : 'h1';
  const status = hours?.label;
  const guest = !compact;
  const motion = guest ? 'transition-[min-height,padding] duration-300 ease-in-out' : '';
  return (
    <header className={cn('relative w-full shrink-0 overflow-hidden bg-ink text-white',
      compact ? 'px-3 pt-2.5 pb-7' : cn(
        'sticky top-0 z-30 px-4', motion,
        collapsed
          ? 'min-h-[4.5rem] py-2.5 pt-[max(8px,env(safe-area-inset-top))]'
          : 'min-h-[9.75rem] pt-[max(14px,env(safe-area-inset-top))] pb-10',
      ))}>
      {bannerImageUrl && <>
        <img src={mediaSrc(bannerImageUrl)} alt="" className="absolute inset-0 size-full object-cover" />
        <div aria-hidden className="absolute inset-0 bg-ink/60" />
      </>}
      {!bannerImageUrl && <div aria-hidden className="absolute inset-0 bg-brand-dark" />}
      <div className={cn('relative mx-auto flex max-w-lg gap-3 transition-[align-items] duration-300 ease-in-out',
        guest && collapsed ? 'items-center' : 'items-start')}>
        <div className={cn('min-w-0 flex-1 transition-[padding] duration-300 ease-in-out', guest && !collapsed && 'pt-1')}>
          <Heading className={cn('font-bold lowercase transition-[font-size,line-height] duration-300 ease-in-out',
            compact ? 'text-xl/[26px]' : collapsed ? 'truncate text-lg/[24px]' : 'text-[26px]/[34px]')}>{locationName}</Heading>
          {address && (
            <div className={cn(guest && 'grid transition-[grid-template-rows,opacity] duration-300 ease-in-out',
              guest && collapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100')}>
              <p className={cn('overflow-hidden text-white/90', compact ? 'text-xs/[17px]' : 'text-sm')}>{address}</p>
            </div>
          )}
          {status && <p className={cn('text-white/95 truncate', compact ? 'text-xs/[17px]' : 'text-sm')}>{status}</p>}
        </div>
        {tel && (
          <a href={`tel:${tel}`} aria-label={`Call ${locationName}`}
            className={cn('grid shrink-0 place-items-center rounded-full bg-white text-brand transition-[width,height] duration-300 ease-in-out hover:bg-blue-50',
              compact ? 'size-8' : collapsed ? 'size-9' : 'size-11')}>
            <Phone size={compact || collapsed ? 16 : 20} aria-hidden />
          </a>
        )}
      </div>
    </header>
  );
}
