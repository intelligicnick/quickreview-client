import { Check, ChevronsUpDown, LoaderCircle, Plus, RefreshCw } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/cn';
import { initialsFromName } from '../lib/initials';
import { useLocationContext, type LocationOption } from '../lib/location-context';
import { SearchPicker } from './MerchantSearch';

function businessLabel(row: LocationOption) {
  return row.businessName.trim() || row.name;
}

function locationLine(row: LocationOption) {
  return row.status === 'INACTIVE' ? `${row.name} · Inactive` : row.name;
}

function monogram(name: string, size: 'trigger' | 'collapsed' | 'row') {
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-lg bg-blue-50 font-semibold text-brand-dark',
        size === 'collapsed' && 'size-9 text-[13px]',
        size === 'trigger' && 'size-9 text-[13px] md:size-[30px] md:rounded-md md:text-[11px]',
        size === 'row' && 'size-10 text-sm md:size-[30px] md:rounded-md md:text-[11px]',
      )}
    >
      {initialsFromName(name)}
    </span>
  );
}

export function LocationSwitcher({ variant = 'sidebar' }: { variant?: 'sidebar' | 'compact' | 'collapsed' }) {
  const { locations, selected, setSelectedId, loading, loadFailed, refresh } = useLocationContext();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const collapsed = variant === 'collapsed';
  const wrap = cn('w-full min-w-0', variant === 'sidebar' && 'md:px-3 md:pb-3', collapsed && 'flex justify-center pb-2');
  const control = cn(
    'flex items-center text-left',
    collapsed && 'size-11 justify-center rounded-xl hover:bg-paper',
    variant === 'compact' && 'min-h-11 w-fit max-w-full gap-1.5 rounded-lg px-1 hover:bg-paper',
    variant === 'sidebar' &&
      'min-h-[60px] w-full gap-3 rounded-xl border border-line bg-white px-3.5 py-2 hover:border-[var(--color-control-border)] md:min-h-12 md:gap-2.5 md:rounded-lg md:px-2.5 md:py-1.5',
  );

  function close() {
    setOpen(false);
    setQuery('');
  }

  if (locations.length === 0) {
    const message = loading ? 'Loading locations…' : loadFailed ? 'Retry loading locations' : 'Add your first location';
    const Icon = loading ? LoaderCircle : loadFailed ? RefreshCw : Plus;
    const content = (
      <>
        <Icon aria-hidden size={18} className={cn('shrink-0', loading && 'motion-safe:animate-spin')} />
        <span className={collapsed ? 'sr-only' : 'text-sm font-medium'}>{message}</span>
      </>
    );
    return (
      <div className={cn(wrap, loading ? 'text-muted' : 'text-brand')}>
        {loading ? (
          <div role="status" className={control}>{content}</div>
        ) : loadFailed ? (
          <button type="button" className={control} title={message} onClick={() => void refresh()}>{content}</button>
        ) : (
          <Link to="/app/businesses" className={control} title={message}>{content}</Link>
        )}
      </div>
    );
  }

  const displayName = selected ? businessLabel(selected) : 'Select location';
  const subtitle = selected ? locationLine(selected) : '';
  const summary = subtitle ? `${displayName}, ${subtitle}` : displayName;
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = open
    ? locations.filter((row) => {
        const text = `${row.businessName} ${row.name}`.toLowerCase();
        return terms.every((term) => text.includes(term));
      })
    : [];

  return (
    <div className={wrap}>
      <button
        type="button"
        ref={trigger}
        className={control}
        title={summary}
        aria-label={`Switch business: ${summary}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {variant !== 'compact' && monogram(displayName, collapsed ? 'collapsed' : 'trigger')}
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate font-semibold text-ink md:text-sm md:leading-[18px]', variant === 'compact' ? 'text-sm' : 'text-[15px] leading-[22px]')}>
                {displayName}
              </span>
              {subtitle && (
                <span className={cn('block truncate text-muted md:text-xs', variant === 'compact' ? 'text-xs' : 'text-[13px] leading-[18px]')}>
                  {subtitle}
                </span>
              )}
            </span>
            <ChevronsUpDown className="size-[18px] shrink-0 text-muted md:size-4" aria-hidden />
          </>
        )}
      </button>
      {open && (
        <SearchPicker
          business
          anchor={trigger}
          query={query}
          onQuery={setQuery}
          onClose={close}
          options={matches.map((row) => ({
            id: row.id,
            title: businessLabel(row),
            subtitle: locationLine(row),
            icon: monogram(businessLabel(row), 'row'),
            current: selected?.id === row.id,
            trailing: selected?.id === row.id ? <Check className="size-5 shrink-0 text-brand md:size-4" aria-hidden /> : null,
            onSelect: () => {
              // Only ids from the authorized list can be selected.
              if (row.id !== selected?.id && locations.some((allowed) => allowed.id === row.id)) setSelectedId(row.id);
            },
          }))}
        />
      )}
    </div>
  );
}
