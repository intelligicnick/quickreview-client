import { useEffect, useRef } from 'react';
import { cn } from '../../lib/cn';
import { VegMark } from './VegMark';

export type MenuCatalogPillId = 'all' | 'featured' | 'combos' | 'veg' | string;

type Props = {
  categories: Array<{ id: string; name: string }>;
  active: MenuCatalogPillId;
  featuredTabLabel?: string;
  showFeaturedPill?: boolean;
  comboTabLabel?: string;
  showComboPill?: boolean;
  showVegPill?: boolean;
  compact?: boolean;
  onChange: (next: MenuCatalogPillId) => void;
};

export function MenuCatalogCategoryPills({ categories, active, featuredTabLabel, showFeaturedPill, comboTabLabel = 'Combos', showComboPill, showVegPill, compact, onChange }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current;
    const pill = el?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (el && pill && (pill.offsetLeft < el.scrollLeft || pill.offsetLeft + pill.offsetWidth > el.scrollLeft + el.clientWidth)) {
      el.scrollLeft = pill.offsetLeft - 8;
    }
  }, [active]);

  const pills = [
    ...(showVegPill ? [{ id: 'veg' as const, name: 'Veg only', veg: true }] : []),
    { id: 'all', name: 'All' },
    ...(showFeaturedPill && featuredTabLabel ? [{ id: 'featured', name: featuredTabLabel }] : []),
    ...(showComboPill ? [{ id: 'combos', name: comboTabLabel }] : []),
    ...categories,
  ];
  return (
    <div ref={bar} role="group" aria-label="Menu sections" className={'relative flex shrink-0 gap-1.5 overflow-x-auto [scrollbar-width:none]'}>
      {pills.map((pill) => {
        const vegPill = 'veg' in pill && pill.veg;
        const on = active === pill.id;
        return (
        <button key={pill.id} type="button" aria-pressed={on} onClick={() => onChange(pill.id)}
          className={cn('shrink-0 cursor-pointer truncate rounded-full border font-semibold whitespace-nowrap focus-visible:-outline-offset-4!',
            compact ? 'h-[30px] max-w-40 px-2.5 text-xs' : 'h-11 max-w-56 px-4 text-sm',
            on
              ? vegPill
                ? 'border-green-800 bg-green-700 text-white focus-visible:outline-white!'
                : 'border-ink bg-ink text-white focus-visible:outline-white!'
              : vegPill
                ? 'border-green-300/80 bg-green-50 text-green-950 hover:bg-green-100'
                : 'border-(--color-control-border) bg-white text-ink hover:bg-paper')}>
          {vegPill ? (
            <span className="inline-flex items-center gap-1.5">
              <VegMark isNonVeg={false} className={cn('mr-0!', on ? 'text-white' : 'text-green-700')} />
              {pill.name}
            </span>
          ) : pill.name}
        </button>
        );
      })}
    </div>
  );
}
