export type DescriptionBlock =
  | { type: 'paragraph'; lines: string[] }
  | { type: 'list'; items: string[] };

const BULLET_START = /^([-*•]|\d+[.)])\s*(.*)$/;
const INLINE_BULLET = /\s+[-*•]\s+/;

function splitDescriptionLine(line: string): { intro?: string; items: string[] } {
  const start = line.match(BULLET_START);
  if (start) {
    const rest = start[2] ?? '';
    const items = rest.split(INLINE_BULLET).map((part) => part.trim()).filter(Boolean);
    return { items: items.length ? items : rest ? [rest] : [] };
  }
  if (INLINE_BULLET.test(line)) {
    const [intro, ...rest] = line.split(INLINE_BULLET);
    return { intro: intro.trim(), items: rest.map((part) => part.trim()).filter(Boolean) };
  }
  return { intro: line, items: [] };
}

export function parseMenuDescription(text: string | null | undefined): DescriptionBlock[] {
  if (!text?.trim()) return [];
  const result: DescriptionBlock[] = [];
  let fresh = true;

  const pushPara = (line: string) => {
    const last = result[result.length - 1];
    if (!fresh && last?.type === 'paragraph') last.lines.push(line);
    else result.push({ type: 'paragraph', lines: [line] });
    fresh = false;
  };
  const pushItem = (item: string) => {
    const last = result[result.length - 1];
    if (!fresh && last?.type === 'list') last.items.push(item);
    else result.push({ type: 'list', items: [item] });
    fresh = false;
  };

  for (const raw of text.replace(/;/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) {
      fresh = true;
      continue;
    }
    const { intro, items } = splitDescriptionLine(line);
    if (intro) pushPara(intro);
    for (const item of items) pushItem(item);
  }
  return result;
}

export function plainMenuDescription(text: string | null | undefined): string {
  return parseMenuDescription(text)
    .flatMap((block) => (block.type === 'list' ? block.items : block.lines))
    .join(' ')
    .trim();
}

function runMenuDescriptionSelfCheck() {
  const list = parseMenuDescription('- one\n- two');
  if (list.length !== 1 || list[0]?.type !== 'list' || (list[0] as { items: string[] }).items.length !== 2) {
    throw new Error('menu-description: list parse failed');
  }
  const paras = parseMenuDescription('Line one\n\nLine two');
  if (paras.length !== 2 || paras[0]?.type !== 'paragraph' || paras[1]?.type !== 'paragraph') {
    throw new Error('menu-description: paragraph parse failed');
  }
  const marked = parseMenuDescription('Soft cotton; - Machine wash - Do not bleach');
  if (
    marked.length !== 2
    || marked[0]?.type !== 'paragraph'
    || marked[0].lines[0] !== 'Soft cotton'
    || marked[1]?.type !== 'list'
    || marked[1].items.join('|') !== 'Machine wash|Do not bleach'
  ) {
    throw new Error('menu-description: semicolon and dash parse failed');
  }
  if (plainMenuDescription('A; B - C') !== 'A B C') {
    throw new Error('menu-description: plain flatten failed');
  }
}

if (import.meta.env?.DEV) {
  runMenuDescriptionSelfCheck();
}
