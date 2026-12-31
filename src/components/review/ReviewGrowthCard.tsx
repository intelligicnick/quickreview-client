import { useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, ErrorState, LoadingState, Segmented, useIsMobile } from '../ui';
import { caption, cardClass, sectionTitle } from './review-data';

export type ReviewGrowthPoint = {
  date: string;
  label: string;
  totalReviews: number;
  dayIncrement: number | null;
  isBaseline: boolean;
};

export type ReviewGrowthData = {
  trackingStartedAt: string | null;
  startedReviewCount: number | null;
  totalReviews: number | null;
  netGained: number | null;
  googleMapsUrl: string | null;
  googleReviewUrl: string | null;
  points: ReviewGrowthPoint[];
};

type Range = '7' | '30' | '90' | 'all';
const RANGES: { id: Range; label: string }[] = [
  { id: '7', label: '7 days' },
  { id: '30', label: '30 days' },
  { id: '90', label: '90 days' },
  { id: 'all', label: 'All time' },
];

const count = (n: number | null) => (n == null ? '—' : n.toLocaleString('en-IN'));
const change = (n: number | null) => (n != null && n > 0 ? `+${count(n)}` : count(n));
const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const dayLabel = (p: ReviewGrowthPoint) => (p.isBaseline ? formatDate(`${p.date}T00:00:00`) : p.label);
const dayChange = (p: ReviewGrowthPoint) => (p.isBaseline ? 'Start' : change(p.dayIncrement));

export function ReviewGrowthCard({ locationId }: { locationId: string }) {
  const mobile = useIsMobile();
  const [range, setRange] = useState<Range>('30');
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<ReviewGrowthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    api<ReviewGrowthData>(`/api/locations/${locationId}/quickreview/review-growth?range=${range}`)
      .then((next) => !cancelled && setData(next), () => !cancelled && setFailed(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [locationId, range, attempt]);

  const reload = () => setAttempt((n) => n + 1);
  const points = data?.points ?? [];
  const totals = points.map((p) => p.totalReviews);
  const min = Math.min(...totals);
  const span = Math.max(1, Math.max(...totals) - min);
  const connected = Boolean(data?.googleReviewUrl || points.length);
  const every = Math.ceil(points.length / (mobile ? 5 : 12));

  const maps = data?.googleMapsUrl && (
    <a href={data.googleMapsUrl} target="_blank" rel="noreferrer" className="ui-btn max-md:min-h-12! max-md:flex-1 max-md:px-2!">
      <ExternalLink aria-hidden size={mobile ? 18 : 16} /> Google Maps
    </a>
  );
  const refresh = points.length < 2 && (
    <Button variant="secondary" className="max-md:flex-1" loading={loading} onClick={reload}>
      {!loading && <RefreshCw aria-hidden />} Refresh
    </Button>
  );
  const pending = !points.length
    ? ['Checking Google for your review count', 'The growth chart starts once we have two daily counts. Refresh in a moment.']
    : ['Your growth chart starts tomorrow', 'We check your Google review count once a day.'];

  return (
    <section className={`${cardClass} flex flex-col gap-3 p-4 md:gap-4 md:p-5`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-[1_1_240px]">
          <h2 className={sectionTitle}>Published Google reviews</h2>
          <p className={caption}>The count shown on your Google profile, checked daily</p>
        </div>
        {points.length > 0 && <Segmented aria-label="Date range for Google reviews" value={range} onChange={setRange} options={RANGES} className="max-md:w-full max-md:[&>button]:px-1.5" />}
        {!mobile && maps}
      </div>

      {failed ? (
        <ErrorState title="Google review count didn’t load" onRetry={reload} />
      ) : !data ? (
        <LoadingState label="Loading Google reviews" rows={2} />
      ) : !connected ? (
        <p className="text-sm/5 text-muted">Connect your Google business on the {mobile ? 'Share' : 'QR & link'} tab to track your review count over time.</p>
      ) : (
        <div aria-busy={loading} className="flex flex-col gap-3 md:gap-4">
          {(!mobile || data.totalReviews != null) && (
            <div className="flex flex-wrap items-center gap-x-12 gap-y-4 rounded-lg bg-paper p-4 md:p-5">
              {[['Total reviews', count(data.totalReviews)], ['Net gained', change(data.netGained)]].map(([label, value]) => (
                <div key={label}>
                  <p className={caption}>{label}</p>
                  <p className="text-2xl/8 font-semibold tabular-nums">{value}</p>
                </div>
              ))}
              {points.length < 2 ? (
                <>
                  <div className="flex-[1_1_280px]">
                    <p className="text-sm/5 font-semibold">{pending[0]}</p>
                    <p className={caption}>{pending[1]}</p>
                  </div>
                  {!mobile && refresh}
                </>
              ) : data.trackingStartedAt && (
                <p className={`flex-[1_1_240px] ${caption}`}>
                  Started tracking on {formatDate(data.trackingStartedAt)}
                  {data.startedReviewCount != null && `, with ${count(data.startedReviewCount)} reviews`}.
                </p>
              )}
            </div>
          )}
          {mobile && data.totalReviews == null && <p className="text-sm/5 text-muted">{pending[0]}. Refresh in a moment.</p>}
          {mobile && (refresh || maps) && <div className="flex gap-2">{refresh}{maps}</div>}

          {points.length >= 2 && (
            <div role="img" aria-label={`Review count from ${count(totals[0])} to ${count(totals[totals.length - 1])}`} className="flex h-44 items-end gap-0.5 sm:gap-1.5">
              {points.map((p, i) => (
                <div key={p.date} title={`${dayLabel(p)}: ${count(p.totalReviews)}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 text-xs/4">
                  {points.length <= (mobile ? 7 : 16) && <span className="font-medium tabular-nums">{count(p.totalReviews)}</span>}
                  <div className="w-full max-w-12 rounded-t bg-brand" style={{ height: `${10 + ((p.totalReviews - min) / span) * 65}%` }} />
                  <span className="h-4 whitespace-nowrap text-muted">{i % every === 0 ? (p.isBaseline ? 'Start' : p.label) : ''}</span>
                </div>
              ))}
            </div>
          )}
          {points.length > 0 && (
            <details open={points.length <= 8}>
              <summary className="cursor-pointer py-3 text-sm/5 font-semibold text-body md:py-2">Daily counts</summary>
              <ul aria-label="Daily Google review counts" className="max-h-96 divide-y divide-line overflow-y-auto rounded-lg border border-line text-sm/5 tabular-nums">
                {points.map((p) => (
                  <li key={p.date} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="min-w-0 flex-1">{dayLabel(p)}</span>
                    <span className="text-body">{count(p.totalReviews)} reviews</span>
                    <span className="w-14 text-right font-semibold">{dayChange(p)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
