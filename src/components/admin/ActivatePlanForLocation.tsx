import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, ApiError } from '../../lib/api';
import { productDisplayName } from '../../lib/admin-products';
import { isTrialPlanCode } from '../../lib/plan-codes';
import { formatINR } from '../../lib/admin-ui';

type Plan = {
  id: string;
  code: string;
  name: string;
  product: string;
  amountInr: number;
  durationDays: number;
  isActive: boolean;
};

type Props = {
  locationId: string;
  locationName: string;
  onActivated?: () => void;
  compact?: boolean;
};

function toggleInSet(ids: Set<string>, id: string, on: boolean): Set<string> {
  const next = new Set(ids);
  if (on) next.add(id);
  else next.delete(id);
  return next;
}

export function ActivatePlanForLocation({ locationId, locationName, onActivated, compact }: Props) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [reason, setReason] = useState('');
  const [durationDays, setDurationDays] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void api<Plan[]>('/api/admin/plans')
      .then((rows) => setPlans(rows.filter((p) => p.isActive)))
      .catch(() => setPlans([]));
  }, []);

  useEffect(() => {
    setSelectedIds(new Set());
    setMessage(null);
    setError(null);
  }, [locationId]);

  const planOptions = useMemo(() => {
    return plans
      .map((plan) => {
        const product = productDisplayName(plan.product);
        const price = `${formatINR(plan.amountInr)} · ${plan.durationDays}d`;
        return { plan, label: `${product} — ${plan.name} (${price})` };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [plans]);

  const selectedCount = selectedIds.size;

  function selectPlans(predicate: (plan: Plan) => boolean) {
    setSelectedIds(new Set(plans.filter(predicate).map((p) => p.id)));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selectedCount || reason.trim().length < 3) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const ids = [...selectedIds];
    const customDays = Number(durationDays);
    const useCustomDays = customDays > 0;
    const failures: string[] = [];
    let lastEndDate = '';

    try {
      for (const planId of ids) {
        const plan = plans.find((p) => p.id === planId);
        try {
          const result = await api<{ id: string; endDate: string }>('/api/admin/subscriptions/comp', {
            method: 'POST',
            body: {
              locationId,
              planId,
              reason: reason.trim(),
              durationDays: useCustomDays ? customDays : undefined,
            },
          });
          lastEndDate = result.endDate;
        } catch (err) {
          const label = plan ? productDisplayName(plan.product) : planId;
          const msg = err instanceof ApiError ? err.message : 'Failed';
          failures.push(`${label}: ${msg}`);
        }
      }

      if (failures.length === ids.length) {
        setError(failures.join(' · '));
      } else {
        const ok = ids.length - failures.length;
        const summary =
          ok === 1 && lastEndDate
            ? `Active until ${lastEndDate}`
            : `Activated ${ok} plan${ok === 1 ? '' : 's'}${lastEndDate ? ` (latest until ${lastEndDate})` : ''}`;
        setMessage(summary);
        if (failures.length) setError(`Some failed: ${failures.join(' · ')}`);
        setReason('');
        setSelectedIds(new Set());
        onActivated?.();
      }
    } finally {
      setBusy(false);
    }
  }

  if (!planOptions.length) return null;

  const presetClass =
    'rounded-lg border border-line bg-white px-2 py-1 text-xs font-medium text-ink hover:bg-paper disabled:opacity-50';

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className={compact ? 'mt-3 border-t border-line pt-3' : 'mt-4 rounded-xl border border-line bg-paper/50 p-3'}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Activate plan</p>
      {!compact ? (
        <p className="mt-0.5 text-xs text-muted">Grants access for {locationName} (logged in admin activity).</p>
      ) : null}

      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="button" className={presetClass} disabled={busy} onClick={() => selectPlans(() => true)}>
          All ({plans.length})
        </button>
        <button
          type="button"
          className={presetClass}
          disabled={busy}
          onClick={() => selectPlans((p) => !isTrialPlanCode(p.code))}
        >
          All monthly
        </button>
        <button
          type="button"
          className={presetClass}
          disabled={busy}
          onClick={() => selectPlans((p) => isTrialPlanCode(p.code))}
        >
          All trial
        </button>
        <button type="button" className={presetClass} disabled={busy || !selectedCount} onClick={() => setSelectedIds(new Set())}>
          Clear
        </button>
      </div>

      <div
        className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-xl border border-line bg-white p-2"
        role="group"
        aria-label="Choose product plans"
      >
        {planOptions.map(({ plan, label }) => (
          <label key={plan.id} className="flex cursor-pointer items-start gap-2 rounded-lg px-1 py-1.5 text-sm hover:bg-paper/80">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={selectedIds.has(plan.id)}
              disabled={busy}
              onChange={(e) => setSelectedIds((prev) => toggleInSet(prev, plan.id, e.target.checked))}
            />
            <span className="min-w-0 leading-snug">{label}</span>
          </label>
        ))}
      </div>
      {selectedCount > 0 ? (
        <p className="mt-1 text-xs text-muted">{selectedCount} selected</p>
      ) : (
        <p className="mt-1 text-xs text-muted">Pick one or more plans (or use All / monthly / trial).</p>
      )}

      <div className="mt-2 flex flex-wrap gap-2">
        <input
          type="number"
          min={1}
          max={3650}
          value={durationDays}
          onChange={(e) => setDurationDays(e.target.value)}
          className="min-h-10 w-28 rounded-xl border border-line bg-white px-3 text-sm"
          placeholder="Days"
          aria-label="Duration in days"
        />
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="min-h-10 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-sm"
          placeholder="Reason (required)"
        />
      </div>
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {message ? <p className="mt-2 text-xs font-semibold text-brand-dark">{message}</p> : null}
      <button
        type="submit"
        disabled={busy || !selectedCount || reason.trim().length < 3}
        className="mt-2 min-h-10 rounded-xl bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? 'Activating…' : selectedCount > 1 ? `Activate ${selectedCount} plans` : 'Activate'}
      </button>
    </form>
  );
}