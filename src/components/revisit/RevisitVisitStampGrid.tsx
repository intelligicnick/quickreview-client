/** Always seven consecutive visit numbers in a sliding window. */
export const REVISIT_VISITS_PER_CARD = 7;

type Props = {
  totalVisits: number;
  size?: 'sm' | 'md';
};

const sizeStyles = {
  sm: {
    row: 'gap-1 px-1.5 py-2',
    circle: 'h-9 w-9 text-[11px]',
    stampText: 'text-[5px] tracking-[0.12em]',
    stampScale: 'scale-[0.92]',
  },
  md: {
    row: 'gap-1.5 px-2 py-3 sm:gap-2 sm:px-3',
    circle: 'h-12 w-12 text-sm sm:h-[3.25rem] sm:w-[3.25rem]',
    stampText: 'text-[6px] sm:text-[7px] tracking-[0.14em]',
    stampScale: 'scale-100 sm:scale-[1.05]',
  },
} as const;

function VisitedRubberStamp({ size }: { size: 'sm' | 'md' }) {
  const s = sizeStyles[size];
  return (
    <span
      className={`-rotate-[14deg] rounded-[3px] border border-brand/55 bg-brand/[0.12] p-px shadow-[1px_2px_0_rgba(0,0,0,0.06)] ${s.stampScale}`}
      aria-hidden
    >
      <span className="block rounded-[2px] border border-brand/40 px-0.5 py-px">
        <span
          className={`block text-center font-black uppercase leading-none text-brand/85 ${s.stampText}`}
        >
          Visited
        </span>
      </span>
    </span>
  );
}

/** e.g. 10 visits → show 7–13 (7,8,9,10 stamped; 11,12,13 open). */
function slidingWindowStart(totalVisits: number): number {
  if (totalVisits <= 0) return 1;
  return Math.max(1, totalVisits - 3);
}

function windowNumbers(start: number): number[] {
  return Array.from({ length: REVISIT_VISITS_PER_CARD }, (_, i) => start + i);
}

function VisitCircle({
  visitNumber,
  visited,
  size,
}: {
  visitNumber: number;
  visited: boolean;
  size: 'sm' | 'md';
}) {
  const s = sizeStyles[size];
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-full border-2 font-bold tabular-nums ${s.circle} ${
        visited
          ? 'border-brand/45 bg-gradient-to-b from-white to-brand/[0.08] text-brand ring-1 ring-brand/15'
          : 'border-line bg-white text-muted'
      }`}
      aria-label={visited ? `Visit ${visitNumber}, completed` : `Visit ${visitNumber}, not yet`}
    >
      <span className={`relative z-0 leading-none ${visited ? 'font-black' : 'font-bold'}`}>
        {visitNumber}
      </span>
      {visited ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <VisitedRubberStamp size={size} />
        </div>
      ) : null}
    </div>
  );
}

export function RevisitVisitStampGrid({ totalVisits, size = 'md' }: Props) {
  const start = slidingWindowStart(totalVisits);
  const numbers = windowNumbers(start);

  return (
    <div>
      <div
        className={`flex items-center justify-center rounded-full border border-line/90 bg-paper/60 shadow-inner ${sizeStyles[size].row}`}
      >
        {numbers.map((n) => (
          <VisitCircle key={n} visited={totalVisits >= n} visitNumber={n} size={size} />
        ))}
      </div>
    </div>
  );
}