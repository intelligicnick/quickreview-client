import { useEffect, useState } from 'react';
import { QrCode, Search, SearchX, User, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import {
  errorText, formatDay, formatPhone, revisitPath, rewardLabel, visitsLabel,
  type RevisitCustomer, type RevisitCustomerDetail, type RevisitReward,
} from '../../lib/revisit-merchant';
import { Button, Dialog, EmptyState, ErrorState, Field, LoadingState, Panel, ProgressBar, ResponsiveTable, StatusPill, useIsMobile } from '../ui';

const LIMIT = 100;

// Mirrors .ui-table, whose layered styles can lose to the base reset depending on load order.
const tableStyles = [
  '[&>div]:rounded-none [&>div]:border-0',
  '[&_table]:w-full [&_table]:min-w-[600px] [&_table]:border-separate [&_table]:border-spacing-0 [&_table]:text-left [&_table]:text-sm [&_table]:text-body [&_table]:tabular-nums',
  '[&_th]:border-b [&_th]:border-line [&_th]:bg-(--color-table-header) [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-xs/[18px] [&_th]:font-medium [&_th]:whitespace-nowrap [&_th]:text-muted',
  '[&_td]:border-b [&_td]:border-line [&_td]:px-4 [&_td]:py-3 [&_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-paper',
  '[&_li+li]:border-t [&_li+li]:border-line',
].join(' ');

function useLoad<T>(path: string, delay = 0) {
  const [state, setState] = useState<{ key?: string; data?: T; error?: string }>({});
  const [attempt, setAttempt] = useState(0);
  const key = `${attempt}:${path}`;
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api<T>(path).then(
        (data) => !cancelled && setState({ key, data }),
        (err) => !cancelled && setState({ key, error: errorText(err, 'Check your connection and try again.') }),
      );
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [key, path, delay]);
  const loading = state.key !== key;
  return { data: state.data, error: loading ? undefined : state.error, loading, retry: () => setAttempt((n) => n + 1) };
}

function Avatar({ name, large }: { name: string | null; large?: boolean }) {
  const initials = name?.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full font-semibold',
      large ? 'size-10 text-sm' : 'size-9 text-[13px]', initials ? 'bg-blue-50 text-brand-dark' : 'bg-paper text-body')}>
      {initials || <User size={16} />}
    </span>
  );
}

function RewardPill({ label, status }: { label: string; status: string | null }) {
  const redeemed = status === 'redeemed';
  return (
    <StatusPill variant={redeemed ? 'neutral' : 'active'} dot={false}
      label={redeemed ? `${label}, redeemed` : label} className="[overflow-wrap:anywhere] md:whitespace-normal!" />
  );
}

export function RevisitCustomers({ locationId, rewards, onShare }: {
  locationId: string;
  rewards: RevisitReward[];
  onShare: () => void;
}) {
  const mobile = useIsMobile();
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const query = search.trim();
  const base = `${revisitPath(locationId)}/customers`;
  const { data, error, loading, retry } = useLoad<RevisitCustomer[]>(`${base}?search=${encodeURIComponent(query)}`, query ? 250 : 0);

  // The list only carries the reward's name; show what the guest gets when that name is unambiguous.
  const labelFor = (name: string) => {
    const matches = rewards.filter((r) => r.name === name);
    return matches.length === 1 ? rewardLabel(matches[0]!) : name;
  };
  const pill = (c: RevisitCustomer) => c.currentReward && <RewardPill label={labelFor(c.currentReward)} status={c.rewardStatus} />;

  if (!query && !loading && !error && data?.length === 0) {
    return (
      <div className="[&>div]:py-12 [&_p]:max-w-md">
        <EmptyState
          icon={<Users />}
          title="No customers yet"
          description="Guests appear here after they scan and enter their number."
          action={<Button onClick={onShare}><QrCode aria-hidden />Share Quick Revisit QR</Button>}
        />
      </div>
    );
  }

  const field = (
    <Field label="Search customers" hideLabel type="search" prefix={<Search />} placeholder="Search mobile or name"
      value={search} onChange={(e) => setSearch(e.target.value)}
      className="md:max-w-[360px]" inputClassName="md:min-h-9!" />
  );

  const body = (
    <div className={tableStyles}>
      <ResponsiveTable
        label="Customers"
        loading={loading && !data?.length}
        error={error}
        onRetry={retry}
        empty={data?.length === 0 && (
          <div className="[&>div]:border-0">
            <EmptyState
              icon={<SearchX />}
              title="No customers found"
              description="Search by name, or enter at least 4 digits of the mobile number."
              action={<Button variant="secondary" onClick={() => setSearch('')}>Clear search</Button>}
            />
          </div>
        )}
        mobileRows={(data ?? []).map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setOpenId(c.id)}
                className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left [overflow-wrap:anywhere] hover:bg-paper focus-visible:-outline-offset-2">
                <Avatar name={c.name} large />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{c.name || 'No name given'}</span>
                  <span className="block text-[13px]/[19px] text-muted">
                    {c.mobile}{c.lastVisitAt && `, ${formatDay(c.lastVisitAt, false)}`}
                  </span>
                </span>
                <span className="flex max-w-[45%] shrink-0 flex-col items-end gap-0.5 text-right">
                  <span className="text-sm/5 font-semibold text-ink">{visitsLabel(c.totalVisits)}</span>
                  {pill(c)}
                </span>
              </button>
            </li>
          ))}
      >
        <thead>
          <tr>
            <th scope="col" className="w-[30%]">Customer</th>
            <th scope="col" className="w-[24%]">Mobile</th>
            <th scope="col" className="w-[10%] text-right">Visits</th>
            <th scope="col" className="w-[18%]">Last visit</th>
            <th scope="col" className="w-[18%]">Reward</th>
          </tr>
        </thead>
        <tbody>
          {(data ?? []).map((c) => (
            <tr key={c.id} onClick={() => setOpenId(c.id)} className="cursor-pointer">
              <td>
                <button type="button" className="flex items-center gap-3 rounded-lg text-left font-semibold text-ink [overflow-wrap:anywhere]">
                  <Avatar name={c.name} />
                  {c.name || 'No name given'}
                </button>
              </td>
              <td className="whitespace-nowrap">{c.mobile}</td>
              <td className="text-right"><strong className="font-semibold text-ink">{c.totalVisits}</strong></td>
              <td className="whitespace-nowrap">{formatDay(c.lastVisitAt)}</td>
              <td>{pill(c) || <span className="text-muted">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </ResponsiveTable>
    </div>
  );

  const more = data?.length === LIMIT && (
    <p className="border-t border-line px-4 py-3 text-[13px] text-muted">Showing the {LIMIT} most recent customers. Search to find others.</p>
  );

  return (
    <>
      {mobile && field}
      <Panel flush>
        {!mobile && <div className="border-b border-line px-4 py-3.5">{field}</div>}
        <div aria-busy={loading}>{body}{more}</div>
      </Panel>
      {openId && <CustomerDetail path={`${base}/${openId}`} labelFor={labelFor} onClose={() => setOpenId(null)} />}
    </>
  );
}

function CustomerDetail({ path, labelFor, onClose }: { path: string; labelFor: (name: string) => string; onClose: () => void }) {
  const { data, error, retry } = useLoad<RevisitCustomerDetail>(path);
  const next = data?.progress.nextReward;
  const heading = 'mb-2 text-base/[23px] font-semibold';
  return (
    <Dialog open variant="side" onClose={onClose} title={data ? data.name || 'No name given' : 'Customer'}
      description={data && formatPhone(data.mobile)}>
      {error ? <ErrorState title="Customer didn’t load" description={error} onRetry={retry} />
        : !data ? <LoadingState label="Loading customer" />
        : (
          <div className="flex flex-col gap-6 [overflow-wrap:anywhere]">
            <div className="rounded-xl border border-line p-4">
              <p className="text-2xl/8 font-bold tabular-nums">{visitsLabel(data.totalVisits)}</p>
              {data.firstVisitAt && <p className="text-[13px]/[19px] text-muted">First visit {formatDay(data.firstVisitAt)}</p>}
              {next && (
                <div className="mt-3 flex flex-col gap-2">
                  <ProgressBar value={data.progress.progressCurrent} max={data.progress.progressTarget} aria-label="Progress to next reward" />
                  <p className="text-[13px]/[19px] text-body">{visitsLabel(data.progress.remaining)} more for {rewardLabel(next)}</p>
                </div>
              )}
            </div>
            {data.rewardsUnlocked.length > 0 && (
              <section>
                <h3 className={heading}>Rewards earned</h3>
                <ul className="divide-y divide-line rounded-xl border border-line">
                  {data.rewardsUnlocked.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{labelFor(r.name)}</p>
                        <p className="text-[13px]/[19px] text-muted">Code {r.rewardCode}, {formatDay(r.unlockedAt)}</p>
                      </div>
                      <StatusPill variant={r.status === 'redeemed' ? 'neutral' : 'active'} dot={false}
                        label={r.status === 'redeemed' ? 'Redeemed' : 'Earned'} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section>
              <h3 className={heading}>Visit history</h3>
              {data.visits.length ? (
                <ul className="divide-y divide-line rounded-xl border border-line">
                  {data.visits.map((v) => (
                    <li key={v.id} className="flex flex-wrap justify-between gap-x-3 px-4 py-3">
                      <span className="font-semibold">Visit {v.visitNumber}</span>
                      <span className="text-body">
                        {formatDay(v.visitedAt)}, {new Date(v.visitedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted">No visits yet.</p>}
            </section>
          </div>
        )}
    </Dialog>
  );
}
