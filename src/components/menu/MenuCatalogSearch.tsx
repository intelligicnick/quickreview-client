import { Search } from 'lucide-react';
import { cn } from '../../lib/cn';

type Props = { value: string; onChange: (value: string) => void; compact?: boolean; placeholder?: string };

export function MenuCatalogSearch({ value, onChange, compact = false, placeholder = 'Search menu' }: Props) {
  return (
    <div className="relative shrink-0">
      <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        className={cn('block w-full rounded-lg border border-(--color-control-border) bg-white pr-3 pl-9 text-ink placeholder:text-muted',
          compact ? 'h-9 text-sm' : 'h-12 text-base')} />
    </div>
  );
}
