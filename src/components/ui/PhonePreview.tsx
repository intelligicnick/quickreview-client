import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function PhonePreview({ children, className, footer = true }: { children: ReactNode; className?: string; footer?: boolean }) {
  return (
    <div className={cn('mx-auto w-full max-w-[268px]', className)}>
      <div className="flex h-[500px] flex-col overflow-hidden rounded-[32px] border-[6px] border-ink bg-white">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto [scrollbar-width:none]">{children}</div>
        {footer && <p className="shrink-0 py-2 text-center text-[11px]/4 text-muted">Powered by QuickReview</p>}
      </div>
    </div>
  );
}
