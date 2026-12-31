import { MenuItemImageCarousel } from './MenuItemImageCarousel';

type DishSlice = { imageUrl?: string | null; name: string };

const gridClass = (count: number) => (count <= 1 ? 'grid-cols-1' : count <= 3 ? (count === 2 ? 'grid-cols-2' : 'grid-cols-3') : 'grid-cols-2 grid-rows-2');

/** Split thumbnails for bundle lines (2 side-by-side, 3–4 in a grid). */
export function MenuComboCombinedImage({ lines, comboName }: { lines: DishSlice[]; comboName: string }) {
  const pictured = lines.filter((line) => line.imageUrl);
  if (!pictured.length) return <MenuItemImageCarousel alt="" />;
  const extra = Math.max(0, pictured.length - 4);
  const slices = pictured.slice(0, 4);
  return (
    <div className="relative size-full" role="img" aria-label={comboName}>
      <div className={`grid size-full gap-px ${gridClass(slices.length)}`}>
        {slices.map((slice, i) => <MenuItemImageCarousel key={i} imageUrl={slice.imageUrl} alt="" className="size-full min-h-0 min-w-0" />)}
      </div>
      {extra > 0 && <span className="pointer-events-none absolute right-0.5 bottom-0.5 rounded bg-ink/80 px-1 text-[10px]/[14px] font-semibold text-white">+{extra}</span>}
    </div>
  );
}
