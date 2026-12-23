import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Users } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { PublicUser } from '../../lib/types';
import { PageHeader } from '../../components/admin/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';

type AdminUser = PublicUser & { businessCount: number };

const FILTERS = [
  { id: '', label: 'All' },
  { id: 'unverified', label: 'Unverified' },
  { id: 'disabled', label: 'Disabled' },
  { id: 'active', label: 'Active' },
] as const;

export function AdminUsersPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const query = params.get('q') ?? '';
  const [draft, setDraft] = useState(query);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setDraft(query);
  }, [query]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const next = new URLSearchParams(params);
      const value = draft.trim();
      if (value) next.set('q', value);
      else next.delete('q');
      if (next.toString() !== params.toString()) setParams(next, { replace: true });
    }, 300);
    return () => window.clearTimeout(handle);
  }, [draft, params, setParams]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      const search = new URLSearchParams();
      if (query) search.set('q', query);
      if (status) search.set('status', status);
      const suffix = search.toString() ? `?${search}` : '';
      try {
        const rows = await api<AdminUser[]>(`/api/admin/users${suffix}`);
        if (!cancelled) {
          setUsers(rows.filter((person) => !person.isSuperAdmin));
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load merchants');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query, status]);

  function setStatus(nextStatus: string) {
    const next = new URLSearchParams(params);
    if (nextStatus) next.set('status', nextStatus);
    else next.delete('status');
    setParams(next);
  }

  const hasActiveFilters = Boolean(query || status);

  function clearFilters() {
    setDraft('');
    setParams({}, { replace: true });
  }

  return (
    <div>
      <PageHeader
        title="Merchants"
        subtitle="Search accounts, then open Merchant 360 to verify payments or enter their panel."
      />
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Search as you type — name or email"
        aria-label="Search merchants"
        className="admin-ctl admin-ctl-form mt-2 w-full"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {FILTERS.map((filter) => (
          <button
            key={filter.id || 'all'}
            type="button"
            onClick={() => setStatus(filter.id)}
            className={`min-h-10 cursor-pointer rounded-full px-3 text-sm font-semibold ${
              status === filter.id ? 'bg-ink text-white' : 'bg-white text-muted ring-1 ring-line'
            }`}
          >
            {filter.label}
          </button>
        ))}
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={clearFilters}
            className="min-h-10 cursor-pointer px-2 text-sm font-semibold text-brand"
          >
            Clear filters
          </button>
        ) : null}
        {!loading ? (
          <span className="ml-auto text-xs text-muted">
            {users.length} {users.length === 1 ? 'merchant' : 'merchants'}
          </span>
        ) : null}
      </div>
      {error ? (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? <p className="mt-6 text-sm text-muted">Loading merchants…</p> : null}
      {!loading && users.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<Users className="h-6 w-6" aria-hidden />}
            title="No merchants match"
            description={
              hasActiveFilters
                ? 'Try a different search or clear filters to see everyone.'
                : 'New registrations will show up here.'
            }
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="cursor-pointer text-sm font-semibold text-brand"
                >
                  Clear filters
                </button>
              ) : undefined
            }
          />
        </div>
      ) : null}
      <div className="mt-4 space-y-3">
        {users.map((person) => (
          <Link
            key={person.id}
            to={`/admin/merchants/${person.id}`}
            className="block rounded-2xl border border-line bg-white p-4 hover:border-brand/40"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{person.name}</p>
                <p className="truncate text-sm text-muted">{person.email}</p>
              </div>
              <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted">
                {person.businessCount} {person.businessCount === 1 ? 'business' : 'businesses'}
              </span>
            </div>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">
              {person.isActive ? 'Active' : 'Disabled'}
              {person.emailVerified ? ' · Email verified' : ' · Email not verified'}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
