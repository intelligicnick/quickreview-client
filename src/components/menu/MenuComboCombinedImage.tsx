import { MenuItemImageCarousel, type MenuImagePlaceholder } from './MenuItemImageCarousel';

type DishSlice = { imageUrl?: string | null; name: string };

type Props = {
  lines: DishSlice[];
  comboName: string;
  placeholder: MenuImagePlaceholder;
  embedded?: boolean;
};

function Half({
  src,
  label,
  placeholder,
  embedded,
}: {
  src: string | null;
  label: string;
  placeholder: MenuImagePlaceholder;
  embedded?: boolean;
}) {
  return (
    <div className="relative h-full min-h-0 overflow-hidden">
      <MenuItemImageCarousel
        imageUrl={src}
        alt={label}
        placeholder={placeholder}
        size="tile"
        embedded={embedded}
      />
    </div>
  );
}

function gridClass(sliceCount: number): string {
  if (sliceCount <= 1) return 'grid-cols-1';
  if (sliceCount === 2) return 'grid-cols-2';
  if (sliceCount === 3) return 'grid-cols-3';
  return 'grid-cols-2 grid-rows-2';
}

/** Split thumbnails for bundle lines (2 side-by-side, 3–4 in a grid). */
export function MenuComboCombinedImage({ lines, comboName, placeholder, embedded = true }: Props) {
  const extra = Math.max(0, lines.length - 4);
  const slices = lines.slice(0, 4).map((line) => ({
    src: line.imageUrl ?? null,
    label: line.name,
  }));
  while (slices.length < Math.min(lines.length, 2) && slices.length < 2) {
    slices.push({ src: null, label: `Item ${slices.length + 1}` });
  }
  if (slices.length === 0) {
    slices.push({ src: null, label: comboName });
  }

  return (
    <div className="relative h-full w-full" aria-label={comboName}>
      <div className={`grid h-full w-full ${gridClass(slices.length)}`}>
        {slices.map((slice, i) => (
          <Half
            key={i}
            src={slice.src}
            label={slice.label}
            placeholder={placeholder}
            embedded={embedded}
          />
        ))}
      </div>
      {extra > 0 ? (
        <span className="pointer-events-none absolute bottom-0.5 right-0.5 rounded bg-ink/75 px-1 py-px text-[9px] font-bold text-white">
          +{extra}
        </span>
      ) : null}
    </div>
  );
}