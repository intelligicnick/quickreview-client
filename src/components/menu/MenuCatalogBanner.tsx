import { Phone } from 'lucide-react';
import { mediaSrc } from '../../lib/api';
import { cn } from '../../lib/cn';

type Props = {
  locationName: string;
  address: string | null;
  phone: string | null;
  bannerImageUrl?: string | null;
  compact?: boolean;
};

export function MenuCatalogBanner({ locationName, address, phone, bannerImageUrl, compact }: Props) {
  const tel = phone?.trim() ? phone.replace(/\s/g, '') : null;
  const Heading = compact ? 'h3' : 'h1';
  return (
    <header className={cn('relative w-full shrink-0 overflow-hidden bg-ink text-white', compact ? 'px-3 pt-2.5 pb-6' : 'px-4 pt-[max(12px,env(safe-area-inset-top))] pb-8')}>
      {bannerImageUrl && <>
        <img src={mediaSrc(bannerImageUrl)} alt="" className="absolute inset-0 size-full object-cover" />
        <div aria-hidden className="absolute inset-0 bg-ink/60" />
      </>}
      <div className={cn('relative mx-auto max-w-lg', tel && bannerImageUrl ? '' : 'flex items-start gap-3')}>
        {tel && (
          <a href={`tel:${tel}`} aria-label={`Call ${locationName}`}
            className={cn('grid shrink-0 place-items-center rounded-full bg-white text-brand hover:bg-blue-50',
              compact ? 'size-8' : 'size-11', bannerImageUrl ? 'mb-1 ml-auto' : 'order-last')}>
            <Phone size={compact ? 16 : 20} aria-hidden />
          </a>
        )}
        <div className={cn('min-w-0 flex-1 [overflow-wrap:anywhere]', !(tel && bannerImageUrl) && 'pt-1')}>
          <Heading className={cn('font-bold', compact ? 'text-xl/[26px]' : 'text-2xl/8')}>{locationName}</Heading>
          {address && <p className={compact ? 'text-xs/[17px]' : 'text-sm'}>{address}</p>}
          {tel && <p className={cn('font-medium', compact ? 'text-xs/[17px]' : 'text-sm')}>{phone}</p>}
        </div>
      </div>
    </header>
  );
}
