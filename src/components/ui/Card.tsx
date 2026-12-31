import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function Card({
  children,
  footer,
  className,
}: {
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <article className={cn('min-w-0 overflow-hidden rounded-xl border border-line bg-white', className)}>
      <div className="p-4 md:p-5">{children}</div>
      {footer ? <div className="border-t border-line px-4 py-3 md:px-5">{footer}</div> : null}
    </article>
  );
}
