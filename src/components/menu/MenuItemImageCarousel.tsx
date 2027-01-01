import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { mediaSrc } from '../../lib/api';
import { cn } from '../../lib/cn';

export type MenuImagePlaceholder = 'food' | 'bakery' | 'jewellery' | 'retail' | 'services';

type Props = {
  imageUrls?: string[];
  imageUrl?: string | null;
  alt: string;
  className?: string;
  /** Lets guests swipe between photos. */
  swipe?: boolean;
};

export function MenuItemImageCarousel({ imageUrls, imageUrl, alt, className = 'size-full', swipe }: Props) {
  const [broken, setBroken] = useState<string[]>([]);
  const urls = (imageUrls?.length ? imageUrls : imageUrl ? [imageUrl] : []).slice(0, 2).filter((url) => !broken.includes(url));
  const fail = (url: string) => setBroken((prev) => [...prev, url]);

  if (!urls.length) {
    return <span aria-hidden className={cn('grid shrink-0 place-items-center bg-paper text-muted inset-ring inset-ring-line/60', className)}><ImageIcon size={20} /></span>;
  }
  if (urls.length === 1 || !swipe) {
    return <img src={mediaSrc(urls[0])} alt={alt} loading="lazy" decoding="async" draggable={false} onError={() => fail(urls[0]!)} className={cn('shrink-0 bg-paper object-cover', className)} />;
  }
  return (
    <div tabIndex={0} role="group" aria-label={`${alt} photos`} className={cn('flex snap-x snap-mandatory overflow-x-auto bg-paper', className)}>
      {urls.map((src, index) => (
        <img key={src} src={mediaSrc(src)} alt={`${alt}, photo ${index + 1} of ${urls.length}`} draggable={false} onError={() => fail(src)}
          className="size-full shrink-0 snap-center object-cover" />
      ))}
    </div>
  );
}
