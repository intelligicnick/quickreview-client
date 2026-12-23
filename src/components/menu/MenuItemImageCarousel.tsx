import { Croissant, Gem, Scissors, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { useRef } from 'react';

export type MenuImagePlaceholder = 'food' | 'bakery' | 'jewellery' | 'retail' | 'services';

type Props = {
  imageUrls?: string[];
  imageUrl?: string | null;
  alt: string;
  placeholder: MenuImagePlaceholder;
  size?: 'sm' | 'md' | 'tile';
  /** Flush inside a bordered card (no inner border/radius). */
  embedded?: boolean;
};

function PlaceholderIcon({ kind }: { kind: MenuImagePlaceholder }) {
  const className = 'h-6 w-6';
  switch (kind) {
    case 'bakery':
      return <Croissant className={className} strokeWidth={1.5} />;
    case 'jewellery':
      return <Gem className={className} strokeWidth={1.5} />;
    case 'services':
      return <Scissors className={className} strokeWidth={1.5} />;
    case 'retail':
      return <ShoppingBag className={className} strokeWidth={1.5} />;
    case 'food':
    default:
      return <UtensilsCrossed className={className} strokeWidth={1.5} />;
  }
}

export function MenuItemImageCarousel({
  imageUrls,
  imageUrl,
  alt,
  placeholder,
  size = 'md',
  embedded = false,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const urls = (imageUrls?.length ? imageUrls : imageUrl ? [imageUrl] : []).slice(0, 2);
  const box = embedded
    ? 'h-full w-full'
    : size === 'sm'
      ? 'h-14 w-14'
      : size === 'tile'
        ? 'h-full w-full'
        : 'h-16 w-16';
  const round = embedded || size === 'tile' ? 'rounded-none' : 'rounded-xl';
  const frameBorder = embedded || size === 'tile' ? '' : 'border border-line/60';
  const placeholderRound = embedded ? 'rounded-none' : 'rounded-xl';

  if (!urls.length) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-orange-50 to-amber-100 text-amber-800 ${placeholderRound} ${box}`}
        aria-hidden
      >
        <PlaceholderIcon kind={placeholder} />
      </div>
    );
  }

  if (urls.length === 1) {
    return (
      <div className={`${box} shrink-0 overflow-hidden ${round} ${frameBorder} bg-paper`}>
        <img src={urls[0]} alt={alt} className="h-full w-full object-cover" />
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className={`${box} flex shrink-0 snap-x snap-mandatory overflow-x-auto ${round} ${frameBorder} bg-paper [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
      aria-label={`${alt} photos`}
    >
      {urls.map((src, index) => (
        <img
          key={src}
          src={src}
          alt={index === 0 ? alt : `${alt} ${index + 1}`}
          className="h-full w-full shrink-0 snap-center object-cover"
          draggable={false}
        />
      ))}
    </div>
  );
}
