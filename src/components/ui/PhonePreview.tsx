import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { GuestPoweredBy } from '../GuestPoweredBy';

export function PhonePreview({ children, className, footer = true }: { children: ReactNode; className?: string; footer?: boolean }) {
  return (
    <div className={cn('mx-auto w-full max-w-[268px]', className)}>
      <div className="flex h-[500px] flex-col overflow-hidden rounded-[32px] border-[6px] border-ink bg-white">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto [scrollbar-width:none]">{children}</div>
        {footer && <GuestPoweredBy compact className="shrink-0 border-line/80" />}
      </div>
    </div>
  );
}
