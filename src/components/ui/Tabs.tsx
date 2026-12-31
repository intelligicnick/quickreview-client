import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type TabItem<T extends string> = { id: T; label: string; icon?: ReactNode; badge?: ReactNode };

export function Tabs<T extends string>({
  value,
  onChange,
  items,
  className,
  attached,
  'aria-label': ariaLabel,
}: {
  /** Sits edge to edge directly under the phone header. */
  attached?: boolean;
  value: T;
  onChange: (id: T) => void;
  items: TabItem<T>[];
  className?: string;
  'aria-label'?: string;
}) {
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const tab = selected.current;
    const bar = tab?.parentElement;
    if (tab && bar && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2;
    }
  }, [value]);

  return (
    <nav
      // An inset shadow draws the baseline so the active underline can sit on top of it.
      className={cn('relative flex min-w-0 max-w-full overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-line)] [scrollbar-width:none] md:gap-6', attached && 'mobile-tabs', className)}
      aria-label={ariaLabel}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={active ? selected : undefined}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 border-b-2 px-2 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:-outline-offset-2',
              'max-md:min-h-[46px]! max-md:grow md:min-h-10 md:px-0.5',
              active ? 'border-brand text-brand' : 'border-transparent text-body hover:text-ink',
            )}
          >
            {item.icon && <span aria-hidden className="hidden md:inline-flex [&>svg]:size-4">{item.icon}</span>}
            {item.label}
            {item.badge}
          </button>
        );
      })}
    </nav>
  );
}
