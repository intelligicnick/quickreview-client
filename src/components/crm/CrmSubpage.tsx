import { ChevronLeft } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { Button } from '../ui/Button';

type CrmSubpageProps = {
  title: string;
  description?: string;
  backTo?: string;
  backLabel?: string;
  actions?: ReactNode;
  children: ReactNode;
};

export function CrmSubpage({
  title,
  description,
  backTo,
  backLabel = 'Back',
  actions,
  children,
}: CrmSubpageProps) {
  return (
    <div className="w-full min-w-0 space-y-6">
      {backTo ? (
        <Link
          to={backTo}
          className="inline-flex min-h-10 items-center gap-0.5 text-sm font-semibold text-brand"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
          {backLabel}
        </Link>
      ) : null}
      <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between', !backTo && 'pt-0')}>
        <header className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
        </header>
        {actions ? <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function CrmPanel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-2xl border border-line bg-white p-5 sm:p-6', className)}>{children}</div>;
}

export function CrmFormField({
  label,
  required,
  hint,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('block', className)}>
      <span className="text-sm font-semibold text-ink">
        {label}
        {required ? <span className="text-brand"> *</span> : null}
      </span>
      {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
      <div className="mt-2">{children}</div>
    </div>
  );
}

export function CrmSubmitButton({
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button type="submit" size="md" className={cn('w-full', className)} {...props}>
      {children}
    </Button>
  );
}

export const crmSecondaryLinkClass =
  'flex min-h-11 w-full items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-2';

export function CrmSectionHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{children}</h2>
  );
}