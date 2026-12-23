import { MenuItemDescription } from './MenuItemDescription';

type Props = {
  text: string | null | undefined;
  lineClamp: 1 | 2;
  className?: string;
};

export function MenuClampedDescription({ text, lineClamp, className = '' }: Props) {
  if (!text?.trim()) return null;

  const clampClass = lineClamp === 2 ? 'line-clamp-2' : 'line-clamp-1';

  return (
    <div className={`mt-0.5 min-w-0 ${clampClass} ${className}`.trim()}>
      <MenuItemDescription text={text} />
    </div>
  );
}