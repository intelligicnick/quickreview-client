import type { ReactNode } from 'react';
import { StatusPill, type StatusPillVariant } from './ui/StatusPill';

type PageHeaderProps = {
  breadcrumb?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  status?: { variant: StatusPillVariant; label?: string };
  actions?: ReactNode;
};

export function PageHeader({ breadcrumb, title, description, status, actions }: PageHeaderProps) {
  return (
    <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="min-w-0 [overflow-wrap:anywhere] sm:flex-[1_1_19rem]">
        {breadcrumb ? (
          <p
            className={
              typeof breadcrumb === 'string'
                ? 'mb-1.5 hidden text-xs font-medium text-muted sm:block'
                : 'mb-1.5 text-sm'
            }
          >
            {breadcrumb}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="min-w-0 font-display text-[26px] sm:text-[30px] font-bold leading-tight tracking-[-0.02em] text-ink">
            {title}
          </h1>
          {status ? <StatusPill variant={status.variant} label={status.label} /> : null}
        </div>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm leading-[1.55] text-body">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:max-w-full sm:justify-end">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
