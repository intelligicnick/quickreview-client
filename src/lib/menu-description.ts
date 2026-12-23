export type DescriptionBlock =
  | { type: 'paragraph'; lines: string[] }
  | { type: 'list'; items: string[] };

const BULLET_LINE = /^(\s*[-*•]|\d+[.)])\s+(.*)$/;

export function parseMenuDescription(text: string | null | undefined): DescriptionBlock[] {
  if (!text?.trim()) return [];
  const blocks = text.split(/\n\s*\n/);
  const result: DescriptionBlock[] = [];
  for (const block of blocks) {
    const trimmedLines = block.split('\n').map((line) => line.trimEnd());
    const nonEmpty = trimmedLines.map((l) => l.trim()).filter(Boolean);
    if (nonEmpty.length === 0) continue;
    const allBullets = nonEmpty.every((line) => BULLET_LINE.test(line));
    if (allBullets) {
      result.push({
        type: 'list',
        items: nonEmpty.map((line) => {
          const match = line.match(BULLET_LINE);
          return match ? match[2]! : line;
        }),
      });
    } else {
      result.push({ type: 'paragraph', lines: trimmedLines.filter((l) => l.length > 0) });
    }
  }
  return result;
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
}

if (import.meta.env.DEV) {
  runMenuDescriptionSelfCheck();
}