import { useMemo } from 'react';
import { parseMenuDescription } from '../../lib/menu-description';

type Props = {
  text: string | null | undefined;
  className?: string;
  listClassName?: string;
  lineClamp?: 1 | 2;
};

export function MenuItemDescription({ text, className = '', listClassName = '', lineClamp }: Props) {
  const blocks = useMemo(() => parseMenuDescription(text), [text]);
  if (blocks.length === 0) return null;

  const clamp =
    lineClamp === 2 ? 'line-clamp-2' : lineClamp === 1 ? 'line-clamp-1' : '';

  return (
    <div className={`${clamp} ${className}`.trim()}>
      {blocks.map((block, index) => {
        if (block.type === 'list') {
          return (
            <ul
              key={index}
              className={`${index > 0 ? 'mt-1 ' : ''}list-disc space-y-0.5 pl-4 ${listClassName}`.trim()}
            >
              {block.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index} className={index > 0 ? 'mt-1' : ''}>
            {block.lines.map((line, i) => (
              <span key={i}>
                {i > 0 ? <br /> : null}
                {line}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}