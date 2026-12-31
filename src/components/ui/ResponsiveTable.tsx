import { useSyncExternalStore, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { ErrorState, LoadingState } from './EmptyState';
import './responsive-table.css';

const desktopQuery = '(min-width: 768px)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

type Props = {
  label: string;
  /** Native <thead> and <tbody> shown from 768px up. */
  children: ReactNode;
  /** <ListRow> or <li> items shown below 768px. */
  mobileRows: ReactNode;
  loading?: boolean;
  /** Error message; replaces the rows. */
  error?: ReactNode;
  onRetry?: () => void;
  /** Pass an <EmptyState> only when there are no rows. */
  empty?: ReactNode;
};

export function ResponsiveTable({ label, children, mobileRows, loading, error, onRetry, empty }: Props) {
  // Mount one layout only so row actions, field IDs and menus are never duplicated.
  const isDesktop = useSyncExternalStore(subscribe, () => window.matchMedia(desktopQuery).matches, () => true);

  let content: ReactNode;
  if (loading) content = <LoadingState label={`Loading ${label}`} />;
  else if (error) content = <ErrorState title={`${label} didn’t load`} description={error} onRetry={onRetry} />;
  else if (empty) return <div className="min-w-0">{empty}</div>;
  else if (isDesktop) {
    content = (
      <div className="overflow-x-auto">
        <table aria-label={label} className="ui-table">{children}</table>
      </div>
    );
  } else {
    content = <ul role="list" aria-label={label} className="ui-list">{mobileRows}</ul>;
  }

  return <div className="min-w-0 overflow-hidden rounded-xl border border-line bg-white">{content}</div>;
}

export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  to,
  onClick,
}: {
  /** Initials render as an avatar; any other node renders as given. */
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  to?: string;
  onClick?: () => void;
}) {
  const interactive = Boolean(to || onClick);
  const className = cn(
    'flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left [overflow-wrap:anywhere]',
    interactive && 'cursor-pointer transition-colors hover:bg-paper active:bg-paper focus-visible:-outline-offset-2',
  );
  const inner = (
    <>
      {typeof leading === 'string' ? (
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-brand-dark">
          {leading}
        </span>
      ) : leading}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{title}</span>
        {subtitle ? <span className="block text-[13px]/[19px] text-muted">{subtitle}</span> : null}
      </span>
      {trailing ? <span className="shrink-0">{trailing}</span> : null}
      {interactive && <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />}
    </>
  );

  return (
    <li>
      {to ? <Link to={to} className={className}>{inner}</Link>
        : onClick ? <button type="button" onClick={onClick} className={className}>{inner}</button>
        : <div className={className}>{inner}</div>}
    </li>
  );
}
