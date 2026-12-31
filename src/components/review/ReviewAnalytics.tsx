import { ExternalLink, Eye, MessageSquare, Star } from 'lucide-react';
import { Alert, StatTile, useIsMobile } from '../ui';
import { ReviewGrowthCard } from './ReviewGrowthCard';
import { caption, cardClass, sectionTitle, type ReviewStats } from './review-data';

const count = (n: number) => n.toLocaleString('en-IN');

export function ReviewAnalytics({ locationId, stats, onEditQuestions }: { locationId: string; stats: ReviewStats; onEditQuestions: () => void }) {
  const mobile = useIsMobile();
  const { pageViews, stars, googleOpens, privateFeedback } = stats;
  const left = Math.max(0, pageViews - googleOpens - privateFeedback);
  const pct = (n: number) => (pageViews > 0 ? (n / pageViews) * 100 : 0);
  const views = `${count(pageViews)} page ${pageViews === 1 ? 'view' : 'views'}`;
  const rows: [string, number][] = [
    ['Opened review page', pageViews],
    ['Went to Google', googleOpens],
    ['Private feedback', privateFeedback],
    ['Left without finishing', left],
  ];

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className={mobile ? 'sr-only' : sectionTitle}>Performance <span className="font-normal text-muted">· All time</span></h2>
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          <StatTile tone="blue" icon={<Eye />} value={count(pageViews)} label="Page views" helper={mobile ? 'Repeats included' : 'Every QR scan and link open, repeats included'} />
          <StatTile tone="amber" icon={<Star />} value={count(stars)} label="Star taps" helper={mobile ? 'Every tap' : 'Every tap, including changed ratings'} />
          <StatTile tone="green" icon={<ExternalLink />} value={count(googleOpens)} label="Google link opens" helper={mobile ? 'Not posted reviews' : `${Math.round(pct(googleOpens))}% of page views. Not a count of posted reviews`} />
          <StatTile tone="purple" icon={<MessageSquare />} value={count(privateFeedback)} label="Private feedback" helper={mobile ? 'In your inbox' : 'Messages in your inbox'} />
        </div>
      </section>

      <section className={`${cardClass} flex flex-col gap-4 p-4 md:gap-[18px] md:p-5`}>
        <div>
          <h2 className={sectionTitle}>Guest funnel</h2>
          <p className={caption}>
            {!pageViews ? 'No one has opened your review page yet.' : mobile ? `After each of the ${views}, all time` : `What happened after each of the ${views}`}
          </p>
        </div>
        <ul className="contents md:grid md:grid-cols-[minmax(130px,200px)_minmax(0,1fr)_minmax(84px,auto)] md:gap-x-4 md:gap-y-[18px]">
          {rows.map(([label, value], i) => (
            <li key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-sm/5 md:col-span-3 md:grid-cols-subgrid md:gap-x-4">
              <span className="font-semibold">{label}</span>
              <span className="text-right whitespace-nowrap text-muted tabular-nums md:order-last">
                <strong className="font-semibold text-ink">{count(value)}</strong> · {Number(pct(value).toFixed(1))}%
              </span>
              <span aria-hidden className="col-span-2 h-3 overflow-hidden rounded bg-line/60 md:col-span-1 md:h-5">
                <span className={`block h-full rounded-r ${i === 3 ? 'bg-(--color-toggle-off)' : 'bg-brand'}`} style={{ width: `${Math.min(100, pct(value))}%` }} />
              </span>
            </li>
          ))}
        </ul>
        {pct(left) > 50 && (
          <Alert>
            Most guests leave without finishing. Fewer questions can help.{' '}
            <button type="button" className="cursor-pointer font-semibold hover:underline max-md:min-h-0! max-md:py-3 max-md:-my-3" onClick={onEditQuestions}>Edit questions</button>
          </Alert>
        )}
      </section>

      <ReviewGrowthCard locationId={locationId} />
    </>
  );
}
