import { MessageCircle, Palette, Puzzle, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { useState } from 'react';

const ICONS: Record<string, LucideIcon> = {
  'qr-appearance': Palette,
  'whatsapp-review-template': MessageCircle,
  'quickcommerce-restaurant-suite': UtensilsCrossed,
};

export function PluginIcon({ slug, iconUrl }: { slug: string; iconUrl?: string | null }) {
  const [failed, setFailed] = useState(false);
  const Icon = ICONS[slug] ?? Puzzle;
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-brand-dark">
      {iconUrl && !failed
        ? <img src={iconUrl} alt="" className="size-7 object-contain" onError={() => setFailed(true)} />
        : <Icon size={20} />}
    </span>
  );
}
