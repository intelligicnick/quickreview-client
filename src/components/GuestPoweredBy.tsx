import { BrandMark } from './BrandMark';
import { QuickPickMark } from './QuickPickMark';
import { cn } from '../lib/cn';

export const QUICKREVIEW_SITE = 'https://quickreview.co.in';
export const QUICKREVIEW_DOMAIN = 'quickreview.co.in';

type Props = {
  className?: string;
  /** Tighter footer for cards and revisit screens. */
  compact?: boolean;
  /** QuickPick product mark with text-only QuickReview attribution (guest menu). */
  showQuickPick?: boolean;
};

export function GuestPoweredBy({ className, compact, showQuickPick }: Props) {
  const pad = compact
    ? 'px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]'
    : 'px-4 py-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]';

  const linkClass = cn(
    'group mx-auto flex w-fit max-w-full flex-col items-center text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand',
    showQuickPick ? (compact ? 'gap-1' : 'gap-1.5') : compact ? 'gap-1.5' : 'gap-2',
  );

  const attribution = (
    <p className={cn('text-muted', compact ? 'text-[11px]/[15px]' : 'text-[12px]/[16px]')}>
      Powered by{' '}
      <span className="font-medium text-body/85 underline-offset-2 group-hover:text-brand group-hover:underline">
        {QUICKREVIEW_DOMAIN}
      </span>
    </p>
  );

  if (showQuickPick) {
    return (
      <footer className={cn('border-t border-line/80', pad, className)}>
        <a href={QUICKREVIEW_SITE} target="_blank" rel="noopener noreferrer" className={linkClass}>
          <QuickPickMark
            className={cn(
              'font-semibold',
              compact ? 'text-[1.125rem]' : 'text-[1.25rem] sm:text-[1.35rem]',
            )}
          />
          {attribution}
        </a>
      </footer>
    );
  }

  return (
    <footer className={cn('border-t border-line', pad, className)}>
      <a href={QUICKREVIEW_SITE} target="_blank" rel="noopener noreferrer" className={linkClass}>
        {attribution}
        <BrandMark
          className={cn(
            'mx-auto object-contain opacity-90 transition group-hover:opacity-100',
            compact ? 'h-7! max-w-[8.75rem]!' : 'h-9! max-w-[11rem]! sm:h-10! sm:max-w-[11.5rem]!',
          )}
        />
      </a>
    </footer>
  );
}