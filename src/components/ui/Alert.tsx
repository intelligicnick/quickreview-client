import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

const variants = {
  success: { icon: CircleCheck, colors: 'bg-green-50 text-green-700' },
  info: { icon: Info, colors: 'bg-blue-50 text-brand-dark' },
  warning: { icon: TriangleAlert, colors: 'bg-amber-50 text-amber-800' },
  error: { icon: CircleX, colors: 'bg-red-50 text-red-700' },
};

export function Alert({
  variant = 'info',
  children,
  className,
}: {
  variant?: keyof typeof variants;
  children: ReactNode;
  className?: string;
}) {
  const { icon: Icon, colors } = variants[variant];
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-[13px]/5', colors, className)}
    >
      <Icon aria-hidden size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}
